-- 001_enums_and_core_tables.sql
-- Skema Inti Marketplace Game & Forum Rekber Otomatis

CREATE TYPE user_role AS ENUM ('founder', 'admin_rekber', 'seller', 'buyer');
CREATE TYPE kyc_status AS ENUM ('unverified', 'pending', 'verified', 'rejected');
CREATE TYPE product_type AS ENUM ('game_account', 'instant_topup');
CREATE TYPE fee_model AS ENUM ('flat', 'percent', 'hybrid');
CREATE TYPE transaction_status AS ENUM (
  'pending_payment',
  'paid_in_escrow',
  'in_progress',
  'completed',
  'disputed',
  'refunded',
  'cancelled'
);
CREATE TYPE forum_status AS ENUM ('active', 'closed');
CREATE TYPE ledger_type AS ENUM (
  'escrow_deposit',
  'seller_payout',
  'rekber_fee_payout',
  'platform_fee_payout',
  'buyer_refund',
  'manual_founder_adjustment'
);

-- 1. PROFILES
CREATE TABLE public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT UNIQUE NOT NULL,
  full_name TEXT NOT NULL,
  role user_role NOT NULL DEFAULT 'buyer',
  kyc_status kyc_status NOT NULL DEFAULT 'unverified',
  balance BIGINT NOT NULL DEFAULT 0 CHECK (balance >= 0),
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Trigger otomatis buat profil saat user baru mendaftar via Supabase Auth
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    'buyer'
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

-- 2. PLATFORM SETTINGS (Kontrol Global Pendiri)
CREATE TABLE public.platform_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  platform_fee_percent NUMERIC(5,2) NOT NULL DEFAULT 1.50 CHECK (platform_fee_percent >= 0),
  global_min_rekber_fee BIGINT NOT NULL DEFAULT 5000 CHECK (global_min_rekber_fee >= 0),
  global_max_rekber_fee BIGINT NOT NULL DEFAULT 500000 CHECK (global_max_rekber_fee >= global_min_rekber_fee),
  allow_admin_custom_fee BOOLEAN NOT NULL DEFAULT TRUE,
  updated_by UUID REFERENCES public.profiles(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

INSERT INTO public.platform_settings (id) VALUES (1) ON CONFLICT (id) DO NOTHING;

-- 3. KYC VERIFICATIONS
CREATE TABLE public.kyc_verifications (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  requested_role user_role NOT NULL CHECK (requested_role IN ('seller', 'admin_rekber')),
  id_card_storage_path TEXT NOT NULL,
  selfie_storage_path TEXT NOT NULL,
  bank_name TEXT NOT NULL,
  bank_account_number TEXT NOT NULL,
  bank_account_holder TEXT NOT NULL,
  status kyc_status NOT NULL DEFAULT 'pending',
  reviewed_by UUID REFERENCES public.profiles(id),
  review_notes TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  reviewed_at TIMESTAMPTZ
);

-- 4. REKBER FEE CONFIGS
CREATE TABLE public.rekber_fee_configs (
  admin_id UUID PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  fee_type fee_model NOT NULL DEFAULT 'flat',
  flat_amount BIGINT NOT NULL DEFAULT 10000 CHECK (flat_amount >= 0),
  percent_rate NUMERIC(5,2) NOT NULL DEFAULT 0.00 CHECK (percent_rate >= 0 AND percent_rate <= 25),
  min_fee BIGINT NOT NULL DEFAULT 5000 CHECK (min_fee >= 0),
  max_fee BIGINT NOT NULL DEFAULT 250000 CHECK (max_fee >= min_fee),
  is_available BOOLEAN NOT NULL DEFAULT TRUE,
  is_locked_by_founder BOOLEAN NOT NULL DEFAULT FALSE,
  founder_override_flat BIGINT CHECK (founder_override_flat IS NULL OR founder_override_flat >= 0),
  founder_override_percent NUMERIC(5,2) CHECK (founder_override_percent IS NULL OR (founder_override_percent >= 0 AND founder_override_percent <= 25)),
  updated_by UUID REFERENCES public.profiles(id),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. PRODUCTS
CREATE TABLE public.products (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  seller_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
  game_title TEXT NOT NULL,
  title TEXT NOT NULL,
  description TEXT NOT NULL,
  type product_type NOT NULL,
  price BIGINT NOT NULL CHECK (price > 0),
  stock INT NOT NULL DEFAULT 1 CHECK (stock >= 0),
  instant_delivery_payload JSONB,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 6. TRANSACTIONS
CREATE TABLE public.transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  order_code TEXT UNIQUE NOT NULL,
  product_id UUID NOT NULL REFERENCES public.products(id),
  buyer_id UUID NOT NULL REFERENCES public.profiles(id),
  seller_id UUID NOT NULL REFERENCES public.profiles(id),
  rekber_admin_id UUID REFERENCES public.profiles(id),
  product_type product_type NOT NULL,
  item_price BIGINT NOT NULL CHECK (item_price > 0),
  rekber_fee BIGINT NOT NULL DEFAULT 0 CHECK (rekber_fee >= 0),
  platform_fee BIGINT NOT NULL DEFAULT 0 CHECK (platform_fee >= 0),
  total_payable BIGINT NOT NULL CHECK (total_payable = item_price + rekber_fee + platform_fee),
  fee_override_by_founder BOOLEAN NOT NULL DEFAULT FALSE,
  payment_gateway TEXT NOT NULL DEFAULT 'midtrans',
  gateway_reference TEXT UNIQUE,
  status transaction_status NOT NULL DEFAULT 'pending_payment',
  buyer_confirmed_at TIMESTAMPTZ,
  paid_at TIMESTAMPTZ,
  completed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 7. REKBER FORUMS
CREATE TABLE public.rekber_forums (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID UNIQUE NOT NULL REFERENCES public.transactions(id) ON DELETE CASCADE,
  buyer_id UUID NOT NULL REFERENCES public.profiles(id),
  seller_id UUID NOT NULL REFERENCES public.profiles(id),
  rekber_admin_id UUID NOT NULL REFERENCES public.profiles(id),
  status forum_status NOT NULL DEFAULT 'active',
  opened_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  closed_at TIMESTAMPTZ,
  closed_by UUID REFERENCES public.profiles(id)
);

-- 8. REKBER MESSAGES
CREATE TABLE public.rekber_messages (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  forum_id UUID NOT NULL REFERENCES public.rekber_forums(id) ON DELETE CASCADE,
  sender_id UUID REFERENCES public.profiles(id),
  is_system_message BOOLEAN NOT NULL DEFAULT FALSE,
  message_text TEXT NOT NULL,
  attachment_path TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 9. LEDGER ENTRIES
CREATE TABLE public.ledger_entries (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  transaction_id UUID REFERENCES public.transactions(id),
  user_id UUID NOT NULL REFERENCES public.profiles(id),
  entry_type ledger_type NOT NULL,
  amount BIGINT NOT NULL,
  balance_after BIGINT NOT NULL,
  notes TEXT,
  created_by UUID REFERENCES public.profiles(id),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- INDEXES
CREATE INDEX idx_transactions_buyer ON public.transactions(buyer_id, status);
CREATE INDEX idx_transactions_seller ON public.transactions(seller_id, status);
CREATE INDEX idx_transactions_admin ON public.transactions(rekber_admin_id, status);
CREATE INDEX idx_rekber_forums_status ON public.rekber_forums(status);
CREATE INDEX idx_rekber_messages_forum ON public.rekber_messages(forum_id, created_at);

-- REALTIME PUBLICATION
ALTER PUBLICATION supabase_realtime ADD TABLE public.rekber_messages;
ALTER PUBLICATION supabase_realtime ADD TABLE public.rekber_forums;
ALTER PUBLICATION supabase_realtime ADD TABLE public.transactions;
