-- Migration: app_state_tables
-- Replaces localStorage for notifications and UI preferences

-- ── app_notifications ─────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.app_notifications (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id   TEXT        NOT NULL,
  type        TEXT        NOT NULL,
  message     TEXT        NOT NULL,
  player_name TEXT,
  league_name TEXT,
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  read        BOOLEAN     NOT NULL DEFAULT false
);

CREATE INDEX IF NOT EXISTS idx_app_notifications_player_id ON public.app_notifications(player_id);
CREATE INDEX IF NOT EXISTS idx_app_notifications_created_at ON public.app_notifications(created_at DESC);

ALTER TABLE public.app_notifications ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "open_access_app_notifications" ON public.app_notifications;
CREATE POLICY "open_access_app_notifications"
  ON public.app_notifications FOR ALL TO public USING (true) WITH CHECK (true);

-- ── user_preferences ──────────────────────────────────────────────────────────
CREATE TABLE IF NOT EXISTS public.user_preferences (
  id          UUID        PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id   TEXT        NOT NULL,
  pref_key    TEXT        NOT NULL,
  pref_value  TEXT        NOT NULL DEFAULT 'true',
  created_at  TIMESTAMPTZ NOT NULL DEFAULT now(),
  UNIQUE (player_id, pref_key)
);

CREATE INDEX IF NOT EXISTS idx_user_preferences_player_id ON public.user_preferences(player_id);

ALTER TABLE public.user_preferences ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "open_access_user_preferences" ON public.user_preferences;
CREATE POLICY "open_access_user_preferences"
  ON public.user_preferences FOR ALL TO public USING (true) WITH CHECK (true);

-- ── verified_payment_refs ─────────────────────────────────────────────────────
-- Stores already-verified Paystack references to prevent duplicate verification
CREATE TABLE IF NOT EXISTS public.verified_payment_refs (
  reference   TEXT        PRIMARY KEY,
  player_id   TEXT,
  verified_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

ALTER TABLE public.verified_payment_refs ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "open_access_verified_payment_refs" ON public.verified_payment_refs;
CREATE POLICY "open_access_verified_payment_refs"
  ON public.verified_payment_refs FOR ALL TO public USING (true) WITH CHECK (true);
