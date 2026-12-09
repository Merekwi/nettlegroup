-- NettleVPN live provisioning through Marzban/Xray.
-- Marzban credentials are encrypted by the API before being stored.
CREATE TABLE IF NOT EXISTS public.vpn_panel_config (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  panel_url text NOT NULL,
  panel_username text NOT NULL,
  secret_ciphertext text NOT NULL,
  secret_iv text NOT NULL,
  secret_tag text NOT NULL,
  vless_inbound_tag text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by bigint
);

ALTER TABLE public.vpn_devices
  ADD COLUMN IF NOT EXISTS provider_username text;

CREATE UNIQUE INDEX IF NOT EXISTS vpn_devices_provider_username_unique
  ON public.vpn_devices(provider_username)
  WHERE provider_username IS NOT NULL;

-- Previous generated keys were placeholders, never usable VPN credentials.
UPDATE public.vpn_locations
SET is_demo = false, is_connectable = false
WHERE slug = 'nl-amsterdam';

UPDATE public.vpn_devices
SET status = 'revoked',
    revoked_at = COALESCE(revoked_at, now()),
    updated_at = now()
WHERE device_key LIKE 'DEMO-NL-%' AND status = 'active';

UPDATE public.service_catalog
SET description = 'Доступ к VPN-серверу в Нидерландах. Персональный VLESS-ключ импортируется в Happ.'
WHERE slug = 'prohod';

-- Do not advertise a fake payment method as a real top-up option.
UPDATE public.payment_methods
SET is_active = false, updated_at = now()
WHERE payment_details = 'DEMO_ONLY';
