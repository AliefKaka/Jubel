-- 002_rls_policies.sql
-- Kebijakan Row Level Security & Storage Bucket Privat

CREATE OR REPLACE FUNCTION public.current_user_role()
RETURNS user_role
LANGUAGE sql
STABLE
SECURITY DEFINER
AS $$
  SELECT role FROM public.profiles WHERE id = auth.uid();
$$;

ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.platform_settings ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.kyc_verifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rekber_fee_configs ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.transactions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rekber_forums ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.rekber_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.ledger_entries ENABLE ROW LEVEL SECURITY;

-- PROFILES
CREATE POLICY "profiles_select_authenticated"
  ON public.profiles FOR SELECT TO authenticated USING (TRUE);

CREATE POLICY "profiles_update_own_basic"
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = auth.uid())
  WITH CHECK (
    id = auth.uid()
    AND role = (SELECT role FROM public.profiles WHERE id = auth.uid())
    AND balance = (SELECT balance FROM public.profiles WHERE id = auth.uid())
    AND kyc_status = (SELECT kyc_status FROM public.profiles WHERE id = auth.uid())
  );

CREATE POLICY "profiles_founder_full_access"
  ON public.profiles FOR ALL TO authenticated
  USING (public.current_user_role() = 'founder')
  WITH CHECK (public.current_user_role() = 'founder');

-- PLATFORM SETTINGS
CREATE POLICY "platform_settings_read"
  ON public.platform_settings FOR SELECT TO authenticated USING (TRUE);

CREATE POLICY "platform_settings_founder_write"
  ON public.platform_settings FOR ALL TO authenticated
  USING (public.current_user_role() = 'founder')
  WITH CHECK (public.current_user_role() = 'founder');

-- KYC VERIFICATIONS
CREATE POLICY "kyc_select_own_or_founder"
  ON public.kyc_verifications FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.current_user_role() = 'founder');

CREATE POLICY "kyc_insert_own"
  ON public.kyc_verifications FOR INSERT TO authenticated
  WITH CHECK (user_id = auth.uid() AND status = 'pending');

CREATE POLICY "kyc_founder_manage"
  ON public.kyc_verifications FOR UPDATE TO authenticated
  USING (public.current_user_role() = 'founder')
  WITH CHECK (public.current_user_role() = 'founder');

-- REKBER FEE CONFIGS
CREATE POLICY "fee_configs_select_all"
  ON public.rekber_fee_configs FOR SELECT TO authenticated USING (TRUE);

CREATE POLICY "fee_configs_admin_update_unlocked"
  ON public.rekber_fee_configs FOR UPDATE TO authenticated
  USING (
    admin_id = auth.uid()
    AND public.current_user_role() = 'admin_rekber'
    AND is_locked_by_founder = FALSE
  )
  WITH CHECK (
    admin_id = auth.uid()
    AND is_locked_by_founder = FALSE
    AND founder_override_flat IS NULL
    AND founder_override_percent IS NULL
  );

CREATE POLICY "fee_configs_founder_all"
  ON public.rekber_fee_configs FOR ALL TO authenticated
  USING (public.current_user_role() = 'founder')
  WITH CHECK (public.current_user_role() = 'founder');

-- PRODUCTS
CREATE POLICY "products_select_active"
  ON public.products FOR SELECT TO authenticated
  USING (is_active = TRUE OR seller_id = auth.uid() OR public.current_user_role() = 'founder');

CREATE POLICY "products_seller_manage"
  ON public.products FOR ALL TO authenticated
  USING (
    seller_id = auth.uid()
    AND EXISTS (
      SELECT 1 FROM public.profiles
      WHERE id = auth.uid() AND role IN ('seller', 'founder') AND kyc_status = 'verified'
    )
  );

-- TRANSACTIONS
CREATE POLICY "transactions_participants_read"
  ON public.transactions FOR SELECT TO authenticated
  USING (
    buyer_id = auth.uid()
    OR seller_id = auth.uid()
    OR rekber_admin_id = auth.uid()
    OR public.current_user_role() = 'founder'
  );

-- REKBER FORUMS
CREATE POLICY "forums_participants_read"
  ON public.rekber_forums FOR SELECT TO authenticated
  USING (
    buyer_id = auth.uid()
    OR seller_id = auth.uid()
    OR rekber_admin_id = auth.uid()
    OR public.current_user_role() = 'founder'
  );

-- REKBER MESSAGES
CREATE POLICY "messages_participants_read"
  ON public.rekber_messages FOR SELECT TO authenticated
  USING (
    EXISTS (
      SELECT 1 FROM public.rekber_forums f
      WHERE f.id = forum_id
        AND (
          f.buyer_id = auth.uid()
          OR f.seller_id = auth.uid()
          OR f.rekber_admin_id = auth.uid()
          OR public.current_user_role() = 'founder'
        )
    )
  );

CREATE POLICY "messages_participants_insert_active_only"
  ON public.rekber_messages FOR INSERT TO authenticated
  WITH CHECK (
    sender_id = auth.uid()
    AND is_system_message = FALSE
    AND EXISTS (
      SELECT 1 FROM public.rekber_forums f
      WHERE f.id = forum_id
        AND f.status = 'active'
        AND (
          f.buyer_id = auth.uid()
          OR f.seller_id = auth.uid()
          OR f.rekber_admin_id = auth.uid()
          OR public.current_user_role() = 'founder'
        )
    )
  );

-- LEDGER ENTRIES
CREATE POLICY "ledger_select_own_or_founder"
  ON public.ledger_entries FOR SELECT TO authenticated
  USING (user_id = auth.uid() OR public.current_user_role() = 'founder');

-- STORAGE BUCKETS PRIVAT
INSERT INTO storage.buckets (id, name, public)
VALUES ('kyc-documents', 'kyc-documents', FALSE),
       ('rekber-attachments', 'rekber-attachments', FALSE)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "kyc_upload_own_folder"
  ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'kyc-documents'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

CREATE POLICY "kyc_read_own_or_founder"
  ON storage.objects FOR SELECT TO authenticated
  USING (
    bucket_id = 'kyc-documents'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR public.current_user_role() = 'founder'
    )
  );
