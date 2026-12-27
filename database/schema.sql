-- Nettle Group database schema
-- Applied to Neon project nettlegroup / database nettle_main on 2026-10-29.
-- This file is the reproducible baseline schema. Never put secrets in this file.

CREATE TABLE IF NOT EXISTS public.user_profiles (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  telegram_id BIGINT UNIQUE,
  telegram_username TEXT,
  display_name TEXT,
  is_admin BOOLEAN NOT NULL DEFAULT FALSE,
  google_sub TEXT,
  email TEXT,
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS user_profiles_google_sub_key
  ON public.user_profiles (google_sub) WHERE google_sub IS NOT NULL;
CREATE INDEX IF NOT EXISTS user_profiles_email_idx
  ON public.user_profiles (lower(email)) WHERE email IS NOT NULL;

CREATE TABLE IF NOT EXISTS public.oauth_login_states (
  state_hash TEXT PRIMARY KEY,
  mode TEXT NOT NULL CHECK (mode IN ('login','link')),
  user_id BIGINT REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((mode = 'login' AND user_id IS NULL) OR (mode = 'link' AND user_id IS NOT NULL))
);

CREATE INDEX IF NOT EXISTS oauth_login_states_expiry_idx
  ON public.oauth_login_states (expires_at) WHERE consumed_at IS NULL;

-- Optional app-specific return context for Google sign-in from Verify-connected portals.
ALTER TABLE public.oauth_login_states ADD COLUMN IF NOT EXISTS app TEXT;
ALTER TABLE public.oauth_login_states ADD COLUMN IF NOT EXISTS app_state TEXT;

CREATE TABLE IF NOT EXISTS public.google_oauth_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  client_id TEXT NOT NULL,
  secret_ciphertext TEXT NOT NULL,
  secret_iv TEXT NOT NULL,
  secret_tag TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL
);

CREATE TABLE IF NOT EXISTS public.service_catalog (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  slug TEXT NOT NULL UNIQUE,
  title TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  price_label TEXT NOT NULL DEFAULT '',
  duration_days INTEGER,
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT service_catalog_duration_positive CHECK (duration_days IS NULL OR duration_days > 0)
);

CREATE TABLE IF NOT EXISTS public.payment_methods (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  title TEXT NOT NULL,
  instructions TEXT NOT NULL DEFAULT '',
  payment_details TEXT NOT NULL DEFAULT '',
  is_active BOOLEAN NOT NULL DEFAULT TRUE,
  sort_order INTEGER NOT NULL DEFAULT 0,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.payment_tickets (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_code TEXT NOT NULL UNIQUE,
  user_id BIGINT NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  service_id BIGINT REFERENCES public.service_catalog(id) ON DELETE SET NULL,
  payment_method_id BIGINT REFERENCES public.payment_methods(id) ON DELETE SET NULL,
  amount_label TEXT NOT NULL DEFAULT '',
  payment_reference TEXT NOT NULL DEFAULT '',
  user_comment TEXT NOT NULL DEFAULT '',
  status TEXT NOT NULL DEFAULT 'awaiting_payment',
  admin_comment TEXT NOT NULL DEFAULT '',
  reviewed_by BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT payment_tickets_status_valid CHECK (status IN ('awaiting_payment','paid_submitted','approved','rejected','cancelled'))
);

CREATE TABLE IF NOT EXISTS public.service_grants (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  service_id BIGINT REFERENCES public.service_catalog(id) ON DELETE SET NULL,
  ticket_id BIGINT REFERENCES public.payment_tickets(id) ON DELETE SET NULL,
  granted_by BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  starts_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ,
  status TEXT NOT NULL DEFAULT 'active',
  note TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT service_grants_status_valid CHECK (status IN ('active','expired','revoked')),
  CONSTRAINT service_grants_expiry_valid CHECK (expires_at IS NULL OR expires_at > starts_at)
);

CREATE TABLE IF NOT EXISTS public.minecraft_pass_profiles (
  user_id BIGINT PRIMARY KEY REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  minecraft_username TEXT NOT NULL,
  minecraft_uuid CHAR(32),
  last_changed_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT minecraft_pass_profiles_username_format
    CHECK (minecraft_username ~ '^[A-Za-z0-9_]{3,16}
  setting_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- Nettle Group wallet: balances are integer kopecks, never floating-point rubles.
CREATE TABLE IF NOT EXISTS public.wallet_accounts (
  user_id BIGINT PRIMARY KEY REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  balance_kopecks BIGINT NOT NULL DEFAULT 0 CHECK (balance_kopecks >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.wallet_topups (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_code TEXT NOT NULL UNIQUE,
  user_id BIGINT NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  amount_kopecks BIGINT NOT NULL CHECK (amount_kopecks >= 10000 AND amount_kopecks <= 5000000),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','paid_submitted','approved','rejected','cancelled')),
  payment_reference TEXT NOT NULL DEFAULT '',
  user_comment TEXT NOT NULL DEFAULT '',
  admin_comment TEXT NOT NULL DEFAULT '',
  payment_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  reviewed_by BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  amount_kopecks BIGINT NOT NULL CHECK (amount_kopecks <> 0),
  balance_after_kopecks BIGINT NOT NULL CHECK (balance_after_kopecks >= 0),
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('topup','purchase','refund','adjustment')),
  reference_type TEXT,
  reference_id BIGINT,
  description TEXT NOT NULL DEFAULT '',
  created_by BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS wallet_topups_user_created_idx
  ON public.wallet_topups(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS wallet_topups_status_created_idx
  ON public.wallet_topups(status, created_at DESC);
CREATE INDEX IF NOT EXISTS wallet_transactions_user_created_idx
  ON public.wallet_transactions(user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS wallet_transactions_wallet_topup_unique_idx
  ON public.wallet_transactions(reference_id)
  WHERE reference_type='wallet_topup' AND reference_id IS NOT NULL AND transaction_type='topup';

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_user_id BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS payment_tickets_user_created_idx ON public.payment_tickets(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payment_tickets_status_created_idx ON public.payment_tickets(status, created_at DESC);
CREATE INDEX IF NOT EXISTS service_grants_user_status_idx ON public.service_grants(user_id, status, expires_at);
CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON public.audit_logs(created_at DESC);

-- Euromix native app sign-in codes. See migration
-- database/migrations/2026-11-26-euromix-auth-codes.sql.
CREATE TABLE IF NOT EXISTS public.euromix_auth_codes (
  code_hash TEXT PRIMARY KEY,
  user_id BIGINT REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  telegram_id BIGINT REFERENCES public.user_profiles(telegram_id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT euromix_auth_codes_identity_check CHECK (user_id IS NOT NULL OR telegram_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS euromix_auth_codes_expiry_idx
  ON public.euromix_auth_codes (expires_at)
  WHERE consumed_at IS NULL;

-- Short-lived, one-use links for the initial Google OAuth setup.
-- The raw token is never stored, only its MD5 digest; generated tokens contain 256 bits of randomness.
CREATE TABLE IF NOT EXISTS public.google_oauth_setup_tokens (
  token_hash TEXT PRIMARY KEY CHECK (token_hash ~ '^[a-f0-9]{32}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS google_oauth_setup_tokens_expiry_idx
  ON public.google_oauth_setup_tokens (expires_at)
  WHERE used_at IS NULL;
),
  CONSTRAINT minecraft_pass_profiles_uuid_format
    CHECK (minecraft_uuid ~ '^[a-f0-9]{32}
  setting_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- Nettle Group wallet: balances are integer kopecks, never floating-point rubles.
CREATE TABLE IF NOT EXISTS public.wallet_accounts (
  user_id BIGINT PRIMARY KEY REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  balance_kopecks BIGINT NOT NULL DEFAULT 0 CHECK (balance_kopecks >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.wallet_topups (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_code TEXT NOT NULL UNIQUE,
  user_id BIGINT NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  amount_kopecks BIGINT NOT NULL CHECK (amount_kopecks >= 10000 AND amount_kopecks <= 5000000),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','paid_submitted','approved','rejected','cancelled')),
  payment_reference TEXT NOT NULL DEFAULT '',
  user_comment TEXT NOT NULL DEFAULT '',
  admin_comment TEXT NOT NULL DEFAULT '',
  payment_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  reviewed_by BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  amount_kopecks BIGINT NOT NULL CHECK (amount_kopecks <> 0),
  balance_after_kopecks BIGINT NOT NULL CHECK (balance_after_kopecks >= 0),
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('topup','purchase','refund','adjustment')),
  reference_type TEXT,
  reference_id BIGINT,
  description TEXT NOT NULL DEFAULT '',
  created_by BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS wallet_topups_user_created_idx
  ON public.wallet_topups(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS wallet_topups_status_created_idx
  ON public.wallet_topups(status, created_at DESC);
CREATE INDEX IF NOT EXISTS wallet_transactions_user_created_idx
  ON public.wallet_transactions(user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS wallet_transactions_wallet_topup_unique_idx
  ON public.wallet_transactions(reference_id)
  WHERE reference_type='wallet_topup' AND reference_id IS NOT NULL AND transaction_type='topup';

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_user_id BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS payment_tickets_user_created_idx ON public.payment_tickets(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payment_tickets_status_created_idx ON public.payment_tickets(status, created_at DESC);
CREATE INDEX IF NOT EXISTS service_grants_user_status_idx ON public.service_grants(user_id, status, expires_at);
CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON public.audit_logs(created_at DESC);

-- Euromix native app sign-in codes. See migration
-- database/migrations/2026-11-26-euromix-auth-codes.sql.
CREATE TABLE IF NOT EXISTS public.euromix_auth_codes (
  code_hash TEXT PRIMARY KEY,
  user_id BIGINT REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  telegram_id BIGINT REFERENCES public.user_profiles(telegram_id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT euromix_auth_codes_identity_check CHECK (user_id IS NOT NULL OR telegram_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS euromix_auth_codes_expiry_idx
  ON public.euromix_auth_codes (expires_at)
  WHERE consumed_at IS NULL;

-- Short-lived, one-use links for the initial Google OAuth setup.
-- The raw token is never stored, only its MD5 digest; generated tokens contain 256 bits of randomness.
CREATE TABLE IF NOT EXISTS public.google_oauth_setup_tokens (
  token_hash TEXT PRIMARY KEY CHECK (token_hash ~ '^[a-f0-9]{32}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS google_oauth_setup_tokens_expiry_idx
  ON public.google_oauth_setup_tokens (expires_at)
  WHERE used_at IS NULL;
)
);

CREATE UNIQUE INDEX IF NOT EXISTS minecraft_pass_profiles_username_lower_key
  ON public.minecraft_pass_profiles (lower(minecraft_username));
CREATE UNIQUE INDEX IF NOT EXISTS minecraft_pass_profiles_uuid_key
  ON public.minecraft_pass_profiles (minecraft_uuid);
CREATE INDEX IF NOT EXISTS minecraft_pass_profiles_last_changed_idx
  ON public.minecraft_pass_profiles (last_changed_at);

CREATE TABLE IF NOT EXISTS public.site_settings (
  setting_key TEXT PRIMARY KEY,
  setting_value JSONB NOT NULL DEFAULT '{}'::jsonb,
  updated_by BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);


-- Nettle Group wallet: balances are integer kopecks, never floating-point rubles.
CREATE TABLE IF NOT EXISTS public.wallet_accounts (
  user_id BIGINT PRIMARY KEY REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  balance_kopecks BIGINT NOT NULL DEFAULT 0 CHECK (balance_kopecks >= 0),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.wallet_topups (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  order_code TEXT NOT NULL UNIQUE,
  user_id BIGINT NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  amount_kopecks BIGINT NOT NULL CHECK (amount_kopecks >= 10000 AND amount_kopecks <= 5000000),
  status TEXT NOT NULL DEFAULT 'pending'
    CHECK (status IN ('pending','paid_submitted','approved','rejected','cancelled')),
  payment_reference TEXT NOT NULL DEFAULT '',
  user_comment TEXT NOT NULL DEFAULT '',
  admin_comment TEXT NOT NULL DEFAULT '',
  payment_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb,
  reviewed_by BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  reviewed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.wallet_transactions (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id BIGINT NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  amount_kopecks BIGINT NOT NULL CHECK (amount_kopecks <> 0),
  balance_after_kopecks BIGINT NOT NULL CHECK (balance_after_kopecks >= 0),
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('topup','purchase','refund','adjustment')),
  reference_type TEXT,
  reference_id BIGINT,
  description TEXT NOT NULL DEFAULT '',
  created_by BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS wallet_topups_user_created_idx
  ON public.wallet_topups(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS wallet_topups_status_created_idx
  ON public.wallet_topups(status, created_at DESC);
CREATE INDEX IF NOT EXISTS wallet_transactions_user_created_idx
  ON public.wallet_transactions(user_id, created_at DESC);
CREATE UNIQUE INDEX IF NOT EXISTS wallet_transactions_wallet_topup_unique_idx
  ON public.wallet_transactions(reference_id)
  WHERE reference_type='wallet_topup' AND reference_id IS NOT NULL AND transaction_type='topup';

CREATE TABLE IF NOT EXISTS public.audit_logs (
  id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  actor_user_id BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  action TEXT NOT NULL,
  entity_type TEXT NOT NULL,
  entity_id TEXT,
  details JSONB NOT NULL DEFAULT '{}'::jsonb,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS payment_tickets_user_created_idx ON public.payment_tickets(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS payment_tickets_status_created_idx ON public.payment_tickets(status, created_at DESC);
CREATE INDEX IF NOT EXISTS service_grants_user_status_idx ON public.service_grants(user_id, status, expires_at);
CREATE INDEX IF NOT EXISTS audit_logs_created_idx ON public.audit_logs(created_at DESC);

-- Euromix native app sign-in codes. See migration
-- database/migrations/2026-11-26-euromix-auth-codes.sql.
CREATE TABLE IF NOT EXISTS public.euromix_auth_codes (
  code_hash TEXT PRIMARY KEY,
  user_id BIGINT REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  telegram_id BIGINT REFERENCES public.user_profiles(telegram_id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT euromix_auth_codes_identity_check CHECK (user_id IS NOT NULL OR telegram_id IS NOT NULL)
);

CREATE INDEX IF NOT EXISTS euromix_auth_codes_expiry_idx
  ON public.euromix_auth_codes (expires_at)
  WHERE consumed_at IS NULL;

-- Short-lived, one-use links for the initial Google OAuth setup.
-- The raw token is never stored, only its MD5 digest; generated tokens contain 256 bits of randomness.
CREATE TABLE IF NOT EXISTS public.google_oauth_setup_tokens (
  token_hash TEXT PRIMARY KEY CHECK (token_hash ~ '^[a-f0-9]{32}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS google_oauth_setup_tokens_expiry_idx
  ON public.google_oauth_setup_tokens (expires_at)
  WHERE used_at IS NULL;


-- Unified Nettle Group support inbox.
-- Projects submit messages to one API; project_slug and tags identify the source.
CREATE TABLE IF NOT EXISTS public.support_tickets (
  id BIGSERIAL PRIMARY KEY,
  ticket_code VARCHAR(40) NOT NULL UNIQUE,
  user_id BIGINT NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  project_slug VARCHAR(40) NOT NULL DEFAULT 'nettlevpn',
  subject VARCHAR(160) NOT NULL,
  status VARCHAR(24) NOT NULL DEFAULT 'open'
    CHECK (status IN ('open','waiting_admin','waiting_user','closed')),
  support_mode VARCHAR(16) NOT NULL DEFAULT 'human'
    CHECK (support_mode IN ('ai','human')),
  tags TEXT[] NOT NULL DEFAULT ARRAY['project:nettlevpn']::text[],
  assigned_admin_id BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT support_tickets_project_slug_check
    CHECK (project_slug ~ '^[a-z0-9][a-z0-9-]{1,39}$')
);
CREATE INDEX IF NOT EXISTS support_tickets_user_idx
  ON public.support_tickets(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS support_tickets_project_status_idx
  ON public.support_tickets(project_slug, status, updated_at DESC);
CREATE INDEX IF NOT EXISTS support_tickets_admin_idx
  ON public.support_tickets(status, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.support_messages (
  id BIGSERIAL PRIMARY KEY,
  ticket_id BIGINT NOT NULL REFERENCES public.support_tickets(id) ON DELETE CASCADE,
  sender_role VARCHAR(16) NOT NULL
    CHECK (sender_role IN ('user','admin','assistant','system')),
  sender_user_id BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  source VARCHAR(16) NOT NULL DEFAULT 'web'
    CHECK (source IN ('web','telegram','mobile','api')),
  body VARCHAR(4000) NOT NULL
    CHECK (length(btrim(body)) BETWEEN 1 AND 4000),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS support_messages_ticket_idx
  ON public.support_messages(ticket_id, created_at, id);
