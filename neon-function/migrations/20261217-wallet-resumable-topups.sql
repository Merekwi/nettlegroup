-- Keep the bank/payment instructions attached to the request that the user actually saw.
-- This lets users reopen a pending request after refreshing the page, even if an administrator
-- later changes the default payment details.
ALTER TABLE public.wallet_topups
  ADD COLUMN IF NOT EXISTS payment_snapshot JSONB NOT NULL DEFAULT '{}'::jsonb;

-- A top-up request can create at most one ledger credit, even if a future code path regresses.
CREATE UNIQUE INDEX IF NOT EXISTS wallet_transactions_wallet_topup_unique_idx
  ON public.wallet_transactions(reference_id)
  WHERE reference_type='wallet_topup' AND reference_id IS NOT NULL AND transaction_type='topup';
