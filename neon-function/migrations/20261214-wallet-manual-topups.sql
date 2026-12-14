-- Allow a user to explicitly mark a manual wallet top-up as paid.
-- The balance is credited only after an administrator approves the ticket.
ALTER TABLE public.wallet_topups
  DROP CONSTRAINT IF EXISTS wallet_topups_status_check;

ALTER TABLE public.wallet_topups
  ADD CONSTRAINT wallet_topups_status_check
  CHECK (status = ANY (ARRAY['pending'::text, 'paid_submitted'::text, 'approved'::text, 'rejected'::text, 'cancelled'::text]));
