ALTER TABLE public.vpn_support_messages
  DROP CONSTRAINT IF EXISTS vpn_support_messages_sender_role_check;

ALTER TABLE public.vpn_support_messages
  ADD CONSTRAINT vpn_support_messages_sender_role_check
  CHECK (sender_role IN ('user','admin','assistant'));
