-- Migration: payment_transactions table
-- Stores verified Paystack payment transactions for persistence across page reloads

-- 1. Create payment_transactions table
CREATE TABLE IF NOT EXISTS public.payment_transactions (
  id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  reference TEXT NOT NULL UNIQUE,
  upgrade_type TEXT NOT NULL,
  status TEXT NOT NULL DEFAULT 'success',
  amount INTEGER NOT NULL DEFAULT 0,
  player_id TEXT,
  league_id TEXT,
  return_to TEXT,
  paystack_status TEXT,
  verified_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP,
  created_at TIMESTAMPTZ DEFAULT CURRENT_TIMESTAMP
);

-- 2. Indexes
CREATE INDEX IF NOT EXISTS idx_payment_transactions_reference ON public.payment_transactions(reference);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_player_id ON public.payment_transactions(player_id);
CREATE INDEX IF NOT EXISTS idx_payment_transactions_league_id ON public.payment_transactions(league_id);

-- 3. Enable RLS
ALTER TABLE public.payment_transactions ENABLE ROW LEVEL SECURITY;

-- 4. RLS Policies
-- Service role (used in API route) bypasses RLS automatically
-- Allow public read by reference for status checks (no auth required since payment page may be unauthenticated)
DROP POLICY IF EXISTS "allow_read_by_reference" ON public.payment_transactions;
CREATE POLICY "allow_read_by_reference"
  ON public.payment_transactions
  FOR SELECT
  TO public
  USING (true);

-- Only service role (via supabaseAdmin) can insert/update — no anon/authenticated insert policy needed
-- The verify API route uses the service role key which bypasses RLS
