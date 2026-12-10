-- NettleVPN Admin Android app: secure one-time login and Firebase Cloud Messaging.
CREATE TABLE IF NOT EXISTS public.vpn_admin_mobile_auth_codes (
  code_hash text PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  code_challenge text NOT NULL,
  app_state text NOT NULL,
  expires_at timestamptz NOT NULL,
  consumed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS vpn_admin_mobile_auth_codes_expiry_idx
ON public.vpn_admin_mobile_auth_codes(expires_at)
WHERE consumed_at IS NULL;

CREATE TABLE IF NOT EXISTS public.vpn_admin_push_tokens (
  id bigserial PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  installation_id varchar(128) NOT NULL,
  fcm_token text NOT NULL UNIQUE,
  device_name varchar(160),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  last_seen_at timestamptz NOT NULL DEFAULT now(),
  disabled_at timestamptz,
  UNIQUE(user_id, installation_id)
);

CREATE INDEX IF NOT EXISTS vpn_admin_push_tokens_active_idx
ON public.vpn_admin_push_tokens(user_id)
WHERE disabled_at IS NULL;

CREATE TABLE IF NOT EXISTS public.vpn_admin_push_config (
  id smallint PRIMARY KEY DEFAULT 1 CHECK(id=1),
  project_id varchar(128) NOT NULL,
  service_account_ciphertext text NOT NULL,
  service_account_iv text NOT NULL,
  service_account_tag text NOT NULL,
  updated_by bigint REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);
