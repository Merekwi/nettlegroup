-- Keep NettleVPN's confirmed device actions attached to the unified support tickets.
-- Existing pending-action rows are preserved; their ticket FK now points at support_tickets.
ALTER TABLE public.vpn_support_pending_actions
  DROP CONSTRAINT IF EXISTS vpn_support_pending_actions_ticket_id_fkey;

ALTER TABLE public.vpn_support_pending_actions
  ADD CONSTRAINT vpn_support_pending_actions_ticket_id_fkey
  FOREIGN KEY (ticket_id) REFERENCES public.support_tickets(id) ON DELETE CASCADE;
