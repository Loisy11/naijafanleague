-- ─────────────────────────────────────────────────────────────────────────────
-- Payment-First Onboarding: users + user_leagues tables
-- ─────────────────────────────────────────────────────────────────────────────

-- 1. Core users table (email is the unique identifier)
CREATE TABLE IF NOT EXISTS public.users (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  email       TEXT NOT NULL UNIQUE,
  name        TEXT,
  created_at  TIMESTAMPTZ DEFAULT now(),
  updated_at  TIMESTAMPTZ DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_users_email ON public.users(email);

-- 2. user_leagues junction table
CREATE TABLE IF NOT EXISTS public.user_leagues (
  id          UUID PRIMARY KEY DEFAULT gen_random_uuid(),
  user_id     UUID NOT NULL REFERENCES public.users(id) ON DELETE CASCADE,
  league_id   TEXT NOT NULL,
  status      TEXT NOT NULL DEFAULT 'active',
  joined_at   TIMESTAMPTZ DEFAULT now()
);

CREATE UNIQUE INDEX IF NOT EXISTS idx_user_leagues_user_league
  ON public.user_leagues(user_id, league_id);

CREATE INDEX IF NOT EXISTS idx_user_leagues_user_id ON public.user_leagues(user_id);
CREATE INDEX IF NOT EXISTS idx_user_leagues_league_id ON public.user_leagues(league_id);

-- 3. Extend payment_transactions with onboarding metadata columns
ALTER TABLE public.payment_transactions
  ADD COLUMN IF NOT EXISTS email TEXT,
  ADD COLUMN IF NOT EXISTS full_name TEXT,
  ADD COLUMN IF NOT EXISTS league_code TEXT,
  ADD COLUMN IF NOT EXISTS onboarding_user_id UUID REFERENCES public.users(id) ON DELETE SET NULL;

-- 4. Enable RLS
ALTER TABLE public.users ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.user_leagues ENABLE ROW LEVEL SECURITY;

-- 5. RLS Policies — service-role key bypasses RLS; anon key gets open read for now
--    (webhook uses service-role, so these are primarily for client safety)

DROP POLICY IF EXISTS "users_open_read" ON public.users;
CREATE POLICY "users_open_read"
  ON public.users FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "users_service_write" ON public.users;
CREATE POLICY "users_service_write"
  ON public.users FOR ALL TO service_role USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "user_leagues_open_read" ON public.user_leagues;
CREATE POLICY "user_leagues_open_read"
  ON public.user_leagues FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "user_leagues_service_write" ON public.user_leagues;
CREATE POLICY "user_leagues_service_write"
  ON public.user_leagues FOR ALL TO service_role USING (true) WITH CHECK (true);
