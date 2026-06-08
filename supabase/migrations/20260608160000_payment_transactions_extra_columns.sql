-- Migration: add missing columns to payment_transactions
-- These columns are written by the webhook onboarding handler but were absent from the original schema

ALTER TABLE public.payment_transactions
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS full_name TEXT,
  ADD COLUMN IF NOT EXISTS league_code TEXT,
  ADD COLUMN IF NOT EXISTS onboarding_user_id TEXT;

-- Index for onboarding lookups
CREATE INDEX IF NOT EXISTS idx_payment_transactions_email
  ON public.payment_transactions(email);

CREATE INDEX IF NOT EXISTS idx_payment_transactions_onboarding_user_id
  ON public.payment_transactions(onboarding_user_id);
