ALTER TABLE public.vpn_purchase_orders
  ADD COLUMN IF NOT EXISTS promo_id bigint,
  ADD COLUMN IF NOT EXISTS discount_kopecks bigint NOT NULL DEFAULT 0;

CREATE TABLE IF NOT EXISTS public.vpn_promo_codes (
  id bigserial PRIMARY KEY,
  code varchar(32) NOT NULL UNIQUE,
  discount_type varchar(12) NOT NULL CHECK (discount_type IN ('percent','fixed')),
  discount_value integer NOT NULL CHECK (
    (discount_type='percent' AND discount_value BETWEEN 1 AND 90) OR
    (discount_type='fixed' AND discount_value BETWEEN 1 AND 100000000)
  ),
  max_redemptions integer CHECK (max_redemptions IS NULL OR max_redemptions > 0),
  max_redemptions_per_user integer NOT NULL DEFAULT 1 CHECK (max_redemptions_per_user BETWEEN 1 AND 100),
  redeemed_count integer NOT NULL DEFAULT 0 CHECK (redeemed_count >= 0),
  min_order_kopecks bigint NOT NULL DEFAULT 0 CHECK (min_order_kopecks >= 0),
  service_id bigint REFERENCES public.service_catalog(id) ON DELETE SET NULL,
  starts_at timestamptz NOT NULL DEFAULT now(),
  ends_at timestamptz,
  is_active boolean NOT NULL DEFAULT true,
  created_by bigint REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at IS NULL OR ends_at > starts_at),
  CHECK (max_redemptions IS NULL OR redeemed_count <= max_redemptions)
);

CREATE INDEX IF NOT EXISTS vpn_promo_codes_active_idx
  ON public.vpn_promo_codes(is_active, starts_at, ends_at);

CREATE TABLE IF NOT EXISTS public.vpn_promo_redemptions (
  id bigserial PRIMARY KEY,
  promo_id bigint NOT NULL REFERENCES public.vpn_promo_codes(id) ON DELETE RESTRICT,
  user_id bigint NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  purchase_order_id bigint NOT NULL REFERENCES public.vpn_purchase_orders(id) ON DELETE CASCADE,
  service_grant_id bigint NOT NULL REFERENCES public.service_grants(id) ON DELETE CASCADE,
  original_price_kopecks bigint NOT NULL CHECK (original_price_kopecks > 0),
  discount_kopecks bigint NOT NULL CHECK (discount_kopecks > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE (purchase_order_id)
);

CREATE INDEX IF NOT EXISTS vpn_promo_redemptions_user_idx
  ON public.vpn_promo_redemptions(promo_id, user_id, created_at DESC);

CREATE TABLE IF NOT EXISTS public.vpn_support_tickets (
  id bigserial PRIMARY KEY,
  ticket_code varchar(24) NOT NULL UNIQUE,
  user_id bigint NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  subject varchar(160) NOT NULL,
  status varchar(24) NOT NULL DEFAULT 'open'
    CHECK (status IN ('open','waiting_admin','waiting_user','closed')),
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS vpn_support_tickets_user_idx
  ON public.vpn_support_tickets(user_id, updated_at DESC);
CREATE INDEX IF NOT EXISTS vpn_support_tickets_admin_idx
  ON public.vpn_support_tickets(status, updated_at DESC);

CREATE TABLE IF NOT EXISTS public.vpn_support_messages (
  id bigserial PRIMARY KEY,
  ticket_id bigint NOT NULL REFERENCES public.vpn_support_tickets(id) ON DELETE CASCADE,
  sender_role varchar(12) NOT NULL CHECK (sender_role IN ('user','admin')),
  sender_user_id bigint REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  source varchar(12) NOT NULL DEFAULT 'web' CHECK (source IN ('web','telegram')),
  body varchar(4000) NOT NULL CHECK (length(btrim(body)) BETWEEN 1 AND 4000),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS vpn_support_messages_ticket_idx
  ON public.vpn_support_messages(ticket_id, created_at, id);

CREATE TABLE IF NOT EXISTS public.vpn_support_telegram_links (
  token_hash char(64) PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  expires_at timestamptz NOT NULL,
  used_at timestamptz
);

CREATE TABLE IF NOT EXISTS public.vpn_support_telegram_chats (
  user_id bigint PRIMARY KEY REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  telegram_chat_id bigint NOT NULL UNIQUE,
  telegram_user_id bigint NOT NULL,
  username varchar(64),
  linked_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS public.vpn_support_bot_config (
  id integer PRIMARY KEY DEFAULT 1 CHECK (id=1),
  bot_username varchar(64) NOT NULL,
  token_ciphertext text NOT NULL,
  token_iv varchar(32) NOT NULL,
  token_tag varchar(32) NOT NULL,
  webhook_secret_hash char(64) NOT NULL,
  webhook_registered_at timestamptz,
  updated_by bigint REFERENCES public.user_profiles(id) ON DELETE SET NULL,
  updated_at timestamptz NOT NULL DEFAULT now()
);