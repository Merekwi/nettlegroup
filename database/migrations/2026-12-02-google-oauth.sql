-- Google OAuth for Nettle Group Verify.
-- Additive migration. Preserve existing Telegram profiles and admin flags.
ALTER TABLE public.user_profiles ALTER COLUMN telegram_id DROP NOT NULL;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS google_sub TEXT;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS email TEXT;
ALTER TABLE public.user_profiles ADD COLUMN IF NOT EXISTS avatar_url TEXT;
CREATE UNIQUE INDEX IF NOT EXISTS user_profiles_google_sub_key ON public.user_profiles (google_sub) WHERE google_sub IS NOT NULL;
CREATE INDEX IF NOT EXISTS user_profiles_email_idx ON public.user_profiles (lower(email)) WHERE email IS NOT NULL;
CREATE TABLE IF NOT EXISTS public.oauth_login_states (
  state_hash TEXT PRIMARY KEY,
  mode TEXT NOT NULL CHECK (mode IN ('login','link')),
  user_id BIGINT REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  expires_at TIMESTAMPTZ NOT NULL,
  consumed_at TIMESTAMPTZ,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CHECK ((mode = 'login' AND user_id IS NULL) OR (mode = 'link' AND user_id IS NOT NULL))
);
CREATE INDEX IF NOT EXISTS oauth_login_states_expiry_idx ON public.oauth_login_states (expires_at) WHERE consumed_at IS NULL;
-- One encrypted Google OAuth client configuration. The key is derived from server-only SESSION_SECRET.
CREATE TABLE IF NOT EXISTS public.google_oauth_settings (
  id SMALLINT PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  client_id TEXT NOT NULL,
  secret_ciphertext TEXT NOT NULL,
  secret_iv TEXT NOT NULL,
  secret_tag TEXT NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_by BIGINT REFERENCES public.user_profiles(id) ON DELETE SET NULL
);

-- Optional app-specific return context for Google sign-in from Verify-connected portals.
ALTER TABLE public.oauth_login_states ADD COLUMN IF NOT EXISTS app TEXT;
ALTER TABLE public.oauth_login_states ADD COLUMN IF NOT EXISTS app_state TEXT;
