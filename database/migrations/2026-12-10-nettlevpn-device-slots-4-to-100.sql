ALTER TABLE public.service_grants
  DROP CONSTRAINT IF EXISTS service_grants_device_limit_check;
ALTER TABLE public.service_grants
  ADD CONSTRAINT service_grants_device_limit_check CHECK (device_limit BETWEEN 4 AND 100);

ALTER TABLE public.vpn_purchase_orders
  DROP CONSTRAINT IF EXISTS vpn_purchase_orders_device_count_check;
ALTER TABLE public.vpn_purchase_orders
  ADD CONSTRAINT vpn_purchase_orders_device_count_check CHECK (device_count BETWEEN 4 AND 100);
