-- 003_rpc_escrow_and_fees.sql
-- Fungsi RPC Atomik: Kalkulasi Fee, Konfirmasi Pembeli, Override Pendiri, & Approval KYC

CREATE OR REPLACE FUNCTION public.calculate_rekber_fee(
  p_admin_id UUID,
  p_item_price BIGINT
)
RETURNS TABLE(calculated_fee BIGINT, is_founder_override BOOLEAN)
LANGUAGE plpgsql
STABLE
SECURITY DEFINER
AS $$
DECLARE
  v_cfg public.rekber_fee_configs%ROWTYPE;
  v_global public.platform_settings%ROWTYPE;
  v_raw BIGINT;
BEGIN
  SELECT * INTO v_global FROM public.platform_settings WHERE id = 1;
  SELECT * INTO v_cfg FROM public.rekber_fee_configs WHERE admin_id = p_admin_id;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Konfigurasi fee Admin Rekber tidak ditemukan.';
  END IF;

  IF v_cfg.founder_override_flat IS NOT NULL OR v_cfg.founder_override_percent IS NOT NULL THEN
    v_raw := COALESCE(v_cfg.founder_override_flat, 0)
           + ROUND(p_item_price * COALESCE(v_cfg.founder_override_percent, 0) / 100.0);
    RETURN QUERY SELECT v_raw, TRUE;
    RETURN;
  END IF;

  IF v_cfg.fee_type = 'flat' THEN
    v_raw := v_cfg.flat_amount;
  ELSIF v_cfg.fee_type = 'percent' THEN
    v_raw := ROUND(p_item_price * v_cfg.percent_rate / 100.0);
  ELSE
    v_raw := v_cfg.flat_amount + ROUND(p_item_price * v_cfg.percent_rate / 100.0);
  END IF;

  v_raw := GREATEST(v_raw, v_cfg.min_fee, v_global.global_min_rekber_fee);
  v_raw := LEAST(v_raw, v_cfg.max_fee, v_global.global_max_rekber_fee);

  RETURN QUERY SELECT v_raw, FALSE;
END;
$$;

CREATE OR REPLACE FUNCTION public.confirm_transaction_by_buyer(p_transaction_id UUID)
RETURNS JSONB
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tx public.transactions%ROWTYPE;
  v_forum_id UUID;
  v_seller_new_bal BIGINT;
  v_admin_new_bal BIGINT;
  v_founder_id UUID;
  v_founder_new_bal BIGINT;
BEGIN
  SELECT * INTO v_tx FROM public.transactions WHERE id = p_transaction_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Transaksi tidak ditemukan.';
  END IF;

  IF v_tx.buyer_id <> auth.uid() THEN
    RAISE EXCEPTION 'Akses ditolak: hanya pembeli terkait yang dapat mengonfirmasi transaksi.';
  END IF;

  IF v_tx.status NOT IN ('paid_in_escrow', 'in_progress') THEN
    RAISE EXCEPTION 'Transaksi tidak berada dalam status escrow aktif (status saat ini: %).', v_tx.status;
  END IF;

  UPDATE public.transactions
  SET status = 'completed',
      buyer_confirmed_at = NOW(),
      completed_at = NOW(),
      updated_at = NOW()
  WHERE id = v_tx.id;

  UPDATE public.profiles
  SET balance = balance + v_tx.item_price, updated_at = NOW()
  WHERE id = v_tx.seller_id
  RETURNING balance INTO v_seller_new_bal;

  INSERT INTO public.ledger_entries (transaction_id, user_id, entry_type, amount, balance_after, notes, created_by)
  VALUES (v_tx.id, v_tx.seller_id, 'seller_payout', v_tx.item_price, v_seller_new_bal, 'Pelepasan dana escrow setelah konfirmasi pembeli', auth.uid());

  IF v_tx.rekber_admin_id IS NOT NULL AND v_tx.rekber_fee > 0 THEN
    UPDATE public.profiles
    SET balance = balance + v_tx.rekber_fee, updated_at = NOW()
    WHERE id = v_tx.rekber_admin_id
    RETURNING balance INTO v_admin_new_bal;

    INSERT INTO public.ledger_entries (transaction_id, user_id, entry_type, amount, balance_after, notes, created_by)
    VALUES (v_tx.id, v_tx.rekber_admin_id, 'rekber_fee_payout', v_tx.rekber_fee, v_admin_new_bal, 'Fee rekber transaksi selesai', auth.uid());
  END IF;

  IF v_tx.platform_fee > 0 THEN
    SELECT id INTO v_founder_id FROM public.profiles WHERE role = 'founder' LIMIT 1;
    IF v_founder_id IS NOT NULL THEN
      UPDATE public.profiles
      SET balance = balance + v_tx.platform_fee, updated_at = NOW()
      WHERE id = v_founder_id
      RETURNING balance INTO v_founder_new_bal;

      INSERT INTO public.ledger_entries (transaction_id, user_id, entry_type, amount, balance_after, notes, created_by)
      VALUES (v_tx.id, v_founder_id, 'platform_fee_payout', v_tx.platform_fee, v_founder_new_bal, 'Platform fee transaksi selesai', auth.uid());
    END IF;
  END IF;

  UPDATE public.rekber_forums
  SET status = 'closed', closed_at = NOW(), closed_by = auth.uid()
  WHERE transaction_id = v_tx.id
  RETURNING id INTO v_forum_id;

  IF v_forum_id IS NOT NULL THEN
    INSERT INTO public.rekber_messages (forum_id, is_system_message, message_text)
    VALUES (
      v_forum_id,
      TRUE,
      'Pembeli telah menekan Konfirmasi Selesai. Dana dilepaskan ke Penjual dan Admin Rekber. Forum resmi ditutup.'
    );
  END IF;

  RETURN jsonb_build_object('status', 'completed', 'forum_id', v_forum_id);
END;
$$;

CREATE OR REPLACE FUNCTION public.founder_set_admin_fee_override(
  p_admin_id UUID,
  p_override_flat BIGINT,
  p_override_percent NUMERIC,
  p_lock_admin BOOLEAN
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
BEGIN
  IF public.current_user_role() <> 'founder' THEN
    RAISE EXCEPTION 'Hanya Pendiri yang memiliki otoritas override fee.';
  END IF;

  UPDATE public.rekber_fee_configs
  SET founder_override_flat = p_override_flat,
      founder_override_percent = p_override_percent,
      is_locked_by_founder = p_lock_admin,
      updated_by = auth.uid(),
      updated_at = NOW()
  WHERE admin_id = p_admin_id;
END;
$$;

CREATE OR REPLACE FUNCTION public.founder_resolve_dispute(
  p_transaction_id UUID,
  p_action TEXT,
  p_reason TEXT
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_tx public.transactions%ROWTYPE;
  v_forum_id UUID;
  v_new_bal BIGINT;
BEGIN
  IF public.current_user_role() <> 'founder' THEN
    RAISE EXCEPTION 'Hanya Pendiri yang dapat mengeksekusi resolusi manual.';
  END IF;

  SELECT * INTO v_tx FROM public.transactions WHERE id = p_transaction_id FOR UPDATE;
  IF v_tx.status NOT IN ('paid_in_escrow', 'in_progress', 'disputed') THEN
    RAISE EXCEPTION 'Transaksi sudah final dan tidak dapat diintervensi.';
  END IF;

  IF p_action = 'force_refund' THEN
    UPDATE public.transactions
    SET status = 'refunded', completed_at = NOW(), updated_at = NOW()
    WHERE id = v_tx.id;

    UPDATE public.profiles
    SET balance = balance + v_tx.total_payable, updated_at = NOW()
    WHERE id = v_tx.buyer_id
    RETURNING balance INTO v_new_bal;

    INSERT INTO public.ledger_entries (transaction_id, user_id, entry_type, amount, balance_after, notes, created_by)
    VALUES (v_tx.id, v_tx.buyer_id, 'buyer_refund', v_tx.total_payable, v_new_bal, 'Refund manual Pendiri: ' || p_reason, auth.uid());
  ELSIF p_action = 'force_release' THEN
    UPDATE public.transactions
    SET status = 'completed', completed_at = NOW(), updated_at = NOW()
    WHERE id = v_tx.id;

    UPDATE public.profiles
    SET balance = balance + v_tx.item_price, updated_at = NOW()
    WHERE id = v_tx.seller_id
    RETURNING balance INTO v_new_bal;

    INSERT INTO public.ledger_entries (transaction_id, user_id, entry_type, amount, balance_after, notes, created_by)
    VALUES (v_tx.id, v_tx.seller_id, 'seller_payout', v_tx.item_price, v_new_bal, 'Release manual Pendiri: ' || p_reason, auth.uid());
  ELSE
    RAISE EXCEPTION 'Aksi tidak valid.';
  END IF;

  UPDATE public.rekber_forums
  SET status = 'closed', closed_at = NOW(), closed_by = auth.uid()
  WHERE transaction_id = v_tx.id
  RETURNING id INTO v_forum_id;

  IF v_forum_id IS NOT NULL THEN
    INSERT INTO public.rekber_messages (forum_id, is_system_message, message_text)
    VALUES (v_forum_id, TRUE, 'Resolusi manual oleh Pendiri (' || p_action || '): ' || p_reason || '. Forum ditutup.');
  END IF;
END;
$$;

CREATE OR REPLACE FUNCTION public.founder_review_kyc(
  p_kyc_id UUID,
  p_approve BOOLEAN,
  p_notes TEXT DEFAULT NULL
)
RETURNS VOID
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_kyc public.kyc_verifications%ROWTYPE;
BEGIN
  IF public.current_user_role() <> 'founder' THEN
    RAISE EXCEPTION 'Hanya Pendiri yang dapat meninjau KYC.';
  END IF;

  SELECT * INTO v_kyc FROM public.kyc_verifications WHERE id = p_kyc_id FOR UPDATE;
  IF NOT FOUND THEN
    RAISE EXCEPTION 'Pengajuan KYC tidak ditemukan.';
  END IF;

  UPDATE public.kyc_verifications
  SET status = CASE WHEN p_approve THEN 'verified'::kyc_status ELSE 'rejected'::kyc_status END,
      reviewed_by = auth.uid(),
      review_notes = p_notes,
      reviewed_at = NOW()
  WHERE id = v_kyc.id;

  IF p_approve THEN
    UPDATE public.profiles
    SET role = v_kyc.requested_role,
        kyc_status = 'verified',
        updated_at = NOW()
    WHERE id = v_kyc.user_id;

    IF v_kyc.requested_role = 'admin_rekber' THEN
      INSERT INTO public.rekber_fee_configs (admin_id)
      VALUES (v_kyc.user_id)
      ON CONFLICT (admin_id) DO NOTHING;
    END IF;
  ELSE
    UPDATE public.profiles
    SET kyc_status = 'rejected', updated_at = NOW()
    WHERE id = v_kyc.user_id;
  END IF;
END;
$$;
