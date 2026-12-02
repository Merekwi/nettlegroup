CREATE TABLE IF NOT EXISTS public.google_oauth_setup_tokens (
  token_hash TEXT PRIMARY KEY CHECK (token_hash ~ '^[a-f0-9]{32}$'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  expires_at TIMESTAMPTZ NOT NULL,
  used_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS google_oauth_setup_tokens_expiry_idx
  ON public.google_oauth_setup_tokens (expires_at)
  WHERE used_at IS NULL;
