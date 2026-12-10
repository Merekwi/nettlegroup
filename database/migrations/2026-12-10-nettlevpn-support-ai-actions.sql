CREATE TABLE IF NOT EXISTS public.vpn_support_pending_actions (
  id BIGSERIAL PRIMARY KEY,
  ticket_id BIGINT NOT NULL REFERENCES public.vpn_support_tickets(id) ON DELETE CASCADE,
  user_id BIGINT NOT NULL REFERENCES public.user_profiles(id) ON DELETE CASCADE,
  action_type TEXT NOT NULL CHECK (action_type IN ('revoke_subscription_device')),
  target_id BIGINT NOT NULL,
  status TEXT NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','confirmed','cancelled','expired','failed')),
  expires_at TIMESTAMPTZ NOT NULL DEFAULT (now() + interval '10 minutes'),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now(),
  confirmed_at TIMESTAMPTZ
);

CREATE INDEX IF NOT EXISTS vpn_support_pending_actions_lookup
  ON public.vpn_support_pending_actions(ticket_id,user_id,status,expires_at DESC);

CREATE UNIQUE INDEX IF NOT EXISTS vpn_support_pending_actions_one_pending_per_ticket
  ON public.vpn_support_pending_actions(ticket_id)
  WHERE status='pending';
