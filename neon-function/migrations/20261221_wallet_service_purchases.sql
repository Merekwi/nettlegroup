CREATE TABLE IF NOT EXISTS public.wallet_service_purchases (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  user_id bigint NOT NULL REFERENCES public.user_profiles(id) ON DELETE RESTRICT,
  service_id bigint NOT NULL REFERENCES public.service_catalog(id) ON DELETE RESTRICT,
  service_grant_id bigint NOT NULL REFERENCES public.service_grants(id) ON DELETE RESTRICT,
  request_key uuid NOT NULL,
  amount_kopecks bigint NOT NULL CHECK (amount_kopecks > 0),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT wallet_service_purchases_user_request_key UNIQUE (user_id, request_key)
);
