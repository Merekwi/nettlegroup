-- NettleGroup Verify: native app codes identify a durable Nettle profile.
-- Telegram remains optional and is retained for compatibility with existing clients.
ALTER TABLE public.euromix_auth_codes
  ALTER COLUMN telegram_id DROP NOT NULL;

ALTER TABLE public.euromix_auth_codes
  ADD COLUMN IF NOT EXISTS user_id BIGINT
  REFERENCES public.user_profiles(id) ON DELETE CASCADE;

CREATE INDEX IF NOT EXISTS euromix_auth_codes_user_id_idx
  ON public.euromix_auth_codes(user_id);
