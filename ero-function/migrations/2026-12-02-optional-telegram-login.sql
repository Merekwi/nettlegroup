-- ERO: allow a NettleGroup profile to exist without a Telegram identity.
ALTER TABLE public.ero_users
  ALTER COLUMN telegram_id DROP NOT NULL;

ALTER TABLE public.ero_users
  ADD COLUMN IF NOT EXISTS nettle_user_id BIGINT;

CREATE UNIQUE INDEX IF NOT EXISTS ero_users_nettle_user_id_key
  ON public.ero_users(nettle_user_id)
  WHERE nettle_user_id IS NOT NULL;
