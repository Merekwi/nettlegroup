CREATE TABLE IF NOT EXISTS public.ero_user_api_keys (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id UUID NOT NULL REFERENCES public.ero_users(id) ON DELETE CASCADE,
  provider VARCHAR(32) NOT NULL DEFAULT 'kyrune' CHECK (provider IN ('kyrune')),
  encrypted_key TEXT NOT NULL,
  key_fingerprint VARCHAR(20) NOT NULL,
  key_last4 VARCHAR(4) NOT NULL,
  last_used_at TIMESTAMPTZ,
  last_error TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  CONSTRAINT ero_user_api_keys_user_provider_key UNIQUE (user_id, provider)
);

CREATE INDEX IF NOT EXISTS ero_user_api_keys_provider_idx
  ON public.ero_user_api_keys (provider, updated_at DESC);
