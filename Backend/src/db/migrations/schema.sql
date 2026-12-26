-- Renewly Phase 1 schema (non-custodial, no telco APIs, RA 10173 masked data only)

CREATE EXTENSION IF NOT EXISTS pgcrypto;

-- Auto-update updated_at column
CREATE OR REPLACE FUNCTION public.set_updated_at()
RETURNS TRIGGER
LANGUAGE plpgsql
SET search_path = public
AS $$
BEGIN
  NEW.updated_at = NOW();
  RETURN NEW;
END;
$$;

-- Reference tables (read-only for authenticated users)

CREATE TABLE IF NOT EXISTS public.currencies (
  code TEXT PRIMARY KEY CHECK (code ~ '^[A-Z]{3}$'),
  symbol TEXT NOT NULL,
  name TEXT NOT NULL,
  decimal_places SMALLINT NOT NULL DEFAULT 2 CHECK (decimal_places BETWEEN 0 AND 4),
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_currencies_updated_at
  BEFORE UPDATE ON public.currencies
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.exchange_rates (
  base_code TEXT NOT NULL REFERENCES public.currencies(code) ON UPDATE CASCADE,
  quote_code TEXT NOT NULL REFERENCES public.currencies(code) ON UPDATE CASCADE,
  rate NUMERIC(18, 8) NOT NULL CHECK (rate > 0),
  observed_date DATE NOT NULL,
  provider TEXT NOT NULL,
  fetched_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  PRIMARY KEY (base_code, quote_code, observed_date),
  CHECK (base_code <> quote_code)
);

CREATE INDEX IF NOT EXISTS idx_exchange_rates_observed_date
  ON public.exchange_rates (observed_date DESC);

CREATE INDEX IF NOT EXISTS idx_exchange_rates_pair_date
  ON public.exchange_rates (base_code, quote_code, observed_date DESC);

CREATE TABLE IF NOT EXISTS public.billing_cycles (
  code TEXT PRIMARY KEY CHECK (code ~ '^[a-z0-9_]+$'),
  label TEXT NOT NULL,
  unit TEXT NOT NULL CHECK (unit IN ('hour', 'day', 'week', 'month', 'year')),
  interval_value INTEGER NOT NULL CHECK (interval_value > 0),
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TRIGGER trg_billing_cycles_updated_at
  BEFORE UPDATE ON public.billing_cycles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  slug TEXT NOT NULL CHECK (slug ~ '^[a-z0-9_-]+$'),
  label TEXT NOT NULL,
  icon_key TEXT NOT NULL,
  color_token TEXT NOT NULL,
  is_system BOOLEAN NOT NULL DEFAULT false,
  owner_user_id UUID NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (is_system = true AND owner_user_id IS NULL)
    OR (is_system = false AND owner_user_id IS NOT NULL)
  )
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_system_slug
  ON public.categories (slug)
  WHERE is_system = true;

CREATE UNIQUE INDEX IF NOT EXISTS idx_categories_user_slug
  ON public.categories (owner_user_id, slug)
  WHERE is_system = false;

CREATE TRIGGER trg_categories_updated_at
  BEFORE UPDATE ON public.categories
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.carrier_rules (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  country_code TEXT NOT NULL CHECK (country_code ~ '^[A-Z]{2}$'),
  carrier_slug TEXT NOT NULL CHECK (carrier_slug ~ '^[a-z0-9_]+$'),
  display_name TEXT NOT NULL,
  regular_load_validity_days INTEGER NOT NULL CHECK (regular_load_validity_days > 0),
  sim_inactivity_days INTEGER NOT NULL CHECK (sim_inactivity_days > 0),
  sim_rule_notes TEXT NOT NULL,
  source_url TEXT NOT NULL,
  last_verified_at TIMESTAMPTZ NOT NULL,
  deep_link_url TEXT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (country_code, carrier_slug)
);

CREATE TRIGGER trg_carrier_rules_updated_at
  BEFORE UPDATE ON public.carrier_rules
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.service_directory (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  name TEXT NOT NULL,
  default_category_id UUID NULL REFERENCES public.categories(id) ON DELETE SET NULL,
  billing_platform TEXT NOT NULL,
  manage_url TEXT NULL,
  cancel_guide_url TEXT NULL,
  logo_key TEXT NOT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (name, billing_platform)
);

CREATE TRIGGER trg_service_directory_updated_at
  BEFORE UPDATE ON public.service_directory
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- User and device tables

CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  display_name TEXT NULL,
  base_currency_code TEXT NOT NULL DEFAULT 'PHP' REFERENCES public.currencies(code),
  timezone TEXT NOT NULL DEFAULT 'Asia/Manila',
  payday_schedule JSONB NOT NULL DEFAULT '{"type":"semi_monthly","days":[15,30]}'::jsonb,
  default_reminder_offsets_min INTEGER[] NOT NULL DEFAULT ARRAY[10080, 2880, 360, 60],
  onboarding_completed_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    array_length(default_reminder_offsets_min, 1) IS NULL
    OR array_length(default_reminder_offsets_min, 1) <= 10
  )
);

CREATE TRIGGER trg_profiles_updated_at
  BEFORE UPDATE ON public.profiles
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Auto-create profile on signup
CREATE OR REPLACE FUNCTION public.handle_new_auth_user()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  INSERT INTO public.profiles (id, display_name)
  VALUES (
    NEW.id,
    NULLIF(TRIM(COALESCE(NEW.raw_user_meta_data ->> 'display_name', '')), '')
  )
  ON CONFLICT (id) DO NOTHING;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_auth_user();

REVOKE ALL ON FUNCTION public.handle_new_auth_user() FROM PUBLIC, anon, authenticated;

CREATE TABLE IF NOT EXISTS public.devices (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_install_id TEXT NOT NULL CHECK (char_length(device_install_id) BETWEEN 4 AND 128),
  expo_push_token TEXT NOT NULL CHECK (char_length(expo_push_token) BETWEEN 10 AND 255),
  platform TEXT NOT NULL CHECK (platform IN ('ios', 'android')),
  app_version TEXT NULL,
  is_active BOOLEAN NOT NULL DEFAULT true,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (user_id, device_install_id)
);

CREATE INDEX IF NOT EXISTS idx_devices_user_active
  ON public.devices (user_id)
  WHERE is_active = true;

CREATE TRIGGER trg_devices_updated_at
  BEFORE UPDATE ON public.devices
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.payment_sources (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label TEXT NOT NULL CHECK (char_length(TRIM(label)) BETWEEN 1 AND 80),
  source_type TEXT NOT NULL CHECK (
    source_type IN ('card', 'e_wallet', 'store_balance', 'airtime_load', 'bank', 'cash')
  ),
  currency_code TEXT NOT NULL REFERENCES public.currencies(code),
  -- Last 4 digits only
  last_four TEXT NULL CHECK (last_four IS NULL OR last_four ~ '^[0-9]{4}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_payment_sources_user_id
  ON public.payment_sources (user_id);

CREATE TRIGGER trg_payment_sources_updated_at
  BEFORE UPDATE ON public.payment_sources
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Core domain tables

CREATE TABLE IF NOT EXISTS public.sim_cards (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  label TEXT NOT NULL CHECK (char_length(TRIM(label)) BETWEEN 1 AND 80),
  -- Masked phone number only (blocks 7+ consecutive digits)
  masked_number TEXT NOT NULL CHECK (
    char_length(TRIM(masked_number)) BETWEEN 4 AND 32
    AND masked_number !~ '[0-9]{7,}'
  ),
  carrier_rule_id UUID NOT NULL REFERENCES public.carrier_rules(id),
  last_regular_load_at TIMESTAMPTZ NULL,
  -- User-entered balance memo (not stored e-money)
  regular_load_balance NUMERIC(12, 2) NULL CHECK (
    regular_load_balance IS NULL OR regular_load_balance >= 0
  ),
  currency_code TEXT NOT NULL REFERENCES public.currencies(code),
  last_paid_activity_at TIMESTAMPTZ NULL,
  notes TEXT NULL,
  is_primary_otp BOOLEAN NOT NULL DEFAULT false,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_sim_cards_user_id
  ON public.sim_cards (user_id);

CREATE TRIGGER trg_sim_cards_updated_at
  BEFORE UPDATE ON public.sim_cards
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.subscriptions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title TEXT NOT NULL CHECK (char_length(TRIM(title)) BETWEEN 1 AND 120),
  deadline_mode TEXT NOT NULL CHECK (deadline_mode IN ('auto_renew', 'manual_expiry')),
  status TEXT NOT NULL DEFAULT 'active' CHECK (
    status IN ('active', 'trial', 'paused', 'canceled', 'expired')
  ),
  service_directory_id UUID NULL REFERENCES public.service_directory(id) ON DELETE SET NULL,
  category_id UUID NOT NULL REFERENCES public.categories(id),
  payment_source_id UUID NULL REFERENCES public.payment_sources(id) ON DELETE SET NULL,
  sim_card_id UUID NULL REFERENCES public.sim_cards(id) ON DELETE SET NULL,
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  currency_code TEXT NOT NULL REFERENCES public.currencies(code),
  billing_cycle_code TEXT NULL REFERENCES public.billing_cycles(code),
  custom_unit TEXT NULL CHECK (
    custom_unit IS NULL OR custom_unit IN ('hour', 'day', 'week', 'month', 'year')
  ),
  custom_interval INTEGER NULL CHECK (custom_interval IS NULL OR custom_interval > 0),
  anchor_day SMALLINT NULL CHECK (anchor_day IS NULL OR anchor_day BETWEEN 1 AND 31),
  started_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  next_due_at TIMESTAMPTZ NOT NULL,
  trial_ends_at TIMESTAMPTZ NULL,
  rollover_capable BOOLEAN NOT NULL DEFAULT false,
  data_allowance_gb NUMERIC(10, 2) NULL CHECK (
    data_allowance_gb IS NULL OR data_allowance_gb >= 0
  ),
  notes TEXT NULL,
  custom_reminder_offsets_min INTEGER[] NULL CHECK (
    custom_reminder_offsets_min IS NULL
    OR array_length(custom_reminder_offsets_min, 1) IS NULL
    OR array_length(custom_reminder_offsets_min, 1) <= 10
  ),
  canceled_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  CHECK (
    (billing_cycle_code IS NOT NULL AND custom_unit IS NULL AND custom_interval IS NULL)
    OR (billing_cycle_code IS NULL AND custom_unit IS NOT NULL AND custom_interval IS NOT NULL)
  )
);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_next_due
  ON public.subscriptions (user_id, next_due_at);

CREATE INDEX IF NOT EXISTS idx_subscriptions_user_status
  ON public.subscriptions (user_id, status);

CREATE INDEX IF NOT EXISTS idx_subscriptions_sim_card
  ON public.subscriptions (sim_card_id)
  WHERE sim_card_id IS NOT NULL;

CREATE TRIGGER trg_subscriptions_updated_at
  BEFORE UPDATE ON public.subscriptions
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

CREATE TABLE IF NOT EXISTS public.billing_events (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  subscription_id UUID NOT NULL REFERENCES public.subscriptions(id) ON DELETE CASCADE,
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  event_type TEXT NOT NULL CHECK (
    event_type IN ('charged', 'topped_up', 'price_change', 'canceled', 'renewed', 'expired')
  ),
  amount NUMERIC(12, 2) NOT NULL CHECK (amount >= 0),
  previous_amount NUMERIC(12, 2) NULL CHECK (
    previous_amount IS NULL OR previous_amount >= 0
  ),
  currency_code TEXT NOT NULL REFERENCES public.currencies(code),
  occurred_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  source TEXT NOT NULL DEFAULT 'manual' CHECK (
    source IN ('manual', 'ocr', 'gmail', 'system')
  ),
  external_dedup_hash TEXT NULL UNIQUE,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_billing_events_user_occurred
  ON public.billing_events (user_id, occurred_at DESC);

CREATE INDEX IF NOT EXISTS idx_billing_events_subscription
  ON public.billing_events (subscription_id, occurred_at DESC);

-- Notification logs (users read own, service role writes)

CREATE TABLE IF NOT EXISTS public.notification_logs (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  device_id UUID NULL REFERENCES public.devices(id) ON DELETE SET NULL,
  entity_type TEXT NOT NULL CHECK (
    entity_type IN ('subscription', 'sim_load', 'sim_deactivation', 'trial')
  ),
  entity_id UUID NOT NULL,
  offset_minutes INTEGER NOT NULL CHECK (offset_minutes >= 0),
  target_deadline_at TIMESTAMPTZ NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (
    status IN ('pending', 'sent', 'failed', 'token_invalid')
  ),
  expo_ticket_id TEXT NULL,
  error_message TEXT NULL,
  sent_at TIMESTAMPTZ NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  UNIQUE (device_id, entity_type, entity_id, offset_minutes, target_deadline_at)
);

CREATE INDEX IF NOT EXISTS idx_notification_logs_user_created
  ON public.notification_logs (user_id, created_at DESC);

CREATE INDEX IF NOT EXISTS idx_notification_logs_pending_receipts
  ON public.notification_logs (status, sent_at)
  WHERE status = 'sent' AND expo_ticket_id IS NOT NULL;

CREATE TRIGGER trg_notification_logs_updated_at
  BEFORE UPDATE ON public.notification_logs
  FOR EACH ROW EXECUTE FUNCTION public.set_updated_at();

-- Row-Level Security (RLS)

ALTER TABLE public.currencies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.exchange_rates ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_cycles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.carrier_rules ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.service_directory ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.devices ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.payment_sources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.sim_cards ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.subscriptions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.billing_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.notification_logs ENABLE ROW LEVEL SECURITY;

-- Reference tables: authenticated read-only
CREATE POLICY currencies_select_authenticated
  ON public.currencies FOR SELECT TO authenticated USING (true);

CREATE POLICY exchange_rates_select_authenticated
  ON public.exchange_rates FOR SELECT TO authenticated USING (true);

CREATE POLICY billing_cycles_select_authenticated
  ON public.billing_cycles FOR SELECT TO authenticated USING (true);

CREATE POLICY carrier_rules_select_authenticated
  ON public.carrier_rules FOR SELECT TO authenticated USING (true);

CREATE POLICY service_directory_select_authenticated
  ON public.service_directory FOR SELECT TO authenticated USING (true);

-- Categories: read system + own; CRUD own non-system rows
CREATE POLICY categories_select_visible
  ON public.categories FOR SELECT TO authenticated
  USING (is_system = true OR owner_user_id = (select auth.uid()));

CREATE POLICY categories_insert_own
  ON public.categories FOR INSERT TO authenticated
  WITH CHECK (is_system = false AND owner_user_id = (select auth.uid()));

CREATE POLICY categories_update_own
  ON public.categories FOR UPDATE TO authenticated
  USING (is_system = false AND owner_user_id = (select auth.uid()))
  WITH CHECK (is_system = false AND owner_user_id = (select auth.uid()));

CREATE POLICY categories_delete_own
  ON public.categories FOR DELETE TO authenticated
  USING (is_system = false AND owner_user_id = (select auth.uid()));

-- Profiles: read & update own row (created by auth trigger)
CREATE POLICY profiles_select_own
  ON public.profiles FOR SELECT TO authenticated
  USING (id = (select auth.uid()));

CREATE POLICY profiles_update_own
  ON public.profiles FOR UPDATE TO authenticated
  USING (id = (select auth.uid()))
  WITH CHECK (id = (select auth.uid()));

-- Devices: full CRUD on own devices
CREATE POLICY devices_select_own
  ON public.devices FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY devices_insert_own
  ON public.devices FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY devices_update_own
  ON public.devices FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY devices_delete_own
  ON public.devices FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));

-- Payment sources: full CRUD on own sources
CREATE POLICY payment_sources_select_own
  ON public.payment_sources FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY payment_sources_insert_own
  ON public.payment_sources FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY payment_sources_update_own
  ON public.payment_sources FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY payment_sources_delete_own
  ON public.payment_sources FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));

-- SIM cards: full CRUD on own SIM cards
CREATE POLICY sim_cards_select_own
  ON public.sim_cards FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY sim_cards_insert_own
  ON public.sim_cards FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY sim_cards_update_own
  ON public.sim_cards FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY sim_cards_delete_own
  ON public.sim_cards FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));

-- Subscriptions: full CRUD on own subscriptions
CREATE POLICY subscriptions_select_own
  ON public.subscriptions FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY subscriptions_insert_own
  ON public.subscriptions FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY subscriptions_update_own
  ON public.subscriptions FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid()))
  WITH CHECK (user_id = (select auth.uid()));

CREATE POLICY subscriptions_delete_own
  ON public.subscriptions FOR DELETE TO authenticated
  USING (user_id = (select auth.uid()));

-- Billing events: read & insert own events (append-only audit trail)
CREATE POLICY billing_events_select_own
  ON public.billing_events FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));

CREATE POLICY billing_events_insert_own
  ON public.billing_events FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));

-- Notification logs: users may read their own logs; writes stay restricted to service role
CREATE POLICY notification_logs_select_own
  ON public.notification_logs FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()));
