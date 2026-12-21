CREATE TABLE IF NOT EXISTS public.nettlegroup_admin_bot_config (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  bot_username varchar(64) NOT NULL,
  token_ciphertext text NOT NULL,
  token_iv varchar(64) NOT NULL,
  token_tag varchar(64) NOT NULL,
  webhook_secret_hash char(64) NOT NULL,
  webhook_registered_at timestamptz,
  updated_by bigint REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.nettlegroup_admin_bot_updates (
  update_id bigint PRIMARY KEY,
  status text NOT NULL DEFAULT 'processing' CHECK (status IN ('processing','processed','failed')),
  attempts integer NOT NULL DEFAULT 1 CHECK (attempts > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS nettlegroup_admin_bot_updates_updated_idx
  ON public.nettlegroup_admin_bot_updates (updated_at);
