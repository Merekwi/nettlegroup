ALTER TABLE public.vpn_support_tickets
  ADD COLUMN support_mode varchar(8) NOT NULL DEFAULT 'ai'
  CHECK (support_mode IN ('ai','human'));

UPDATE public.vpn_support_tickets t
SET support_mode='human'
WHERE t.status='waiting_admin'
   OR EXISTS (
     SELECT 1 FROM public.vpn_support_messages m
     WHERE m.ticket_id=t.id AND m.sender_role='admin'
   );

CREATE INDEX vpn_support_tickets_human_admin_idx
  ON public.vpn_support_tickets(status, updated_at DESC)
  WHERE support_mode='human';
