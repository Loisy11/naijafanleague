-- Naija Fan League - Full Schema Migration
-- Countries table
CREATE TABLE IF NOT EXISTS public.countries (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  code text NOT NULL UNIQUE,
  flag_emoji text NOT NULL,
  group_letter text NOT NULL
);

-- Leagues
CREATE TABLE IF NOT EXISTS public.leagues (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  join_code text NOT NULL UNIQUE,
  creator_name text NOT NULL,
  is_premium boolean NOT NULL DEFAULT false,
  max_players integer NOT NULL DEFAULT 10,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Players
CREATE TABLE IF NOT EXISTS public.players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  display_name text NOT NULL,
  country_id uuid REFERENCES public.countries(id),
  total_points integer NOT NULL DEFAULT 0,
  joined_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(league_id, display_name),
  UNIQUE(league_id, country_id)
);

-- Matches
CREATE TABLE IF NOT EXISTS public.matches (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  match_number integer NOT NULL UNIQUE,
  team_a_id uuid NOT NULL REFERENCES public.countries(id),
  team_b_id uuid NOT NULL REFERENCES public.countries(id),
  kickoff_time timestamptz NOT NULL,
  stage text NOT NULL,
  group_letter text,
  result_a integer,
  result_b integer,
  is_final boolean NOT NULL DEFAULT false,
  result_entered_at timestamptz
);

-- Predictions
CREATE TABLE IF NOT EXISTS public.predictions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  match_id uuid NOT NULL REFERENCES public.matches(id),
  predicted_a integer NOT NULL,
  predicted_b integer NOT NULL,
  points_earned integer NOT NULL DEFAULT 0,
  submitted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(player_id, match_id)
);

-- Banter comments (one per player per match)
CREATE TABLE IF NOT EXISTS public.banter_comments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  match_id uuid NOT NULL REFERENCES public.matches(id) ON DELETE CASCADE,
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  content text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(player_id, match_id)
);

-- Player rank history (for tracking rank movement per matchday)
CREATE TABLE IF NOT EXISTS public.player_rank_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  matchday integer NOT NULL,
  rank_position integer NOT NULL,
  points_at_matchday integer NOT NULL DEFAULT 0,
  points_gained integer NOT NULL DEFAULT 0,
  recorded_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(player_id, matchday)
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_players_league_id ON public.players(league_id);
CREATE INDEX IF NOT EXISTS idx_predictions_player_id ON public.predictions(player_id);
CREATE INDEX IF NOT EXISTS idx_predictions_match_id ON public.predictions(match_id);
CREATE INDEX IF NOT EXISTS idx_banter_comments_league_id ON public.banter_comments(league_id);
CREATE INDEX IF NOT EXISTS idx_banter_comments_match_id ON public.banter_comments(match_id);
CREATE INDEX IF NOT EXISTS idx_rank_history_league_id ON public.player_rank_history(league_id);
CREATE INDEX IF NOT EXISTS idx_rank_history_player_id ON public.player_rank_history(player_id);

-- Enable RLS
ALTER TABLE public.countries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.leagues ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.matches ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.predictions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.banter_comments ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.player_rank_history ENABLE ROW LEVEL SECURITY;

-- Public read policies
DROP POLICY IF EXISTS "countries_public_read" ON public.countries;
CREATE POLICY "countries_public_read" ON public.countries FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "leagues_public_read" ON public.leagues;
CREATE POLICY "leagues_public_read" ON public.leagues FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "players_public_read" ON public.players;
CREATE POLICY "players_public_read" ON public.players FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "matches_public_read" ON public.matches;
CREATE POLICY "matches_public_read" ON public.matches FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "predictions_public_read" ON public.predictions;
CREATE POLICY "predictions_public_read" ON public.predictions FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "banter_comments_public_read" ON public.banter_comments;
CREATE POLICY "banter_comments_public_read" ON public.banter_comments FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "rank_history_public_read" ON public.player_rank_history;
CREATE POLICY "rank_history_public_read" ON public.player_rank_history FOR SELECT TO public USING (true);

-- Write policies
DROP POLICY IF EXISTS "leagues_public_insert" ON public.leagues;
CREATE POLICY "leagues_public_insert" ON public.leagues FOR INSERT TO public WITH CHECK (true);

DROP POLICY IF EXISTS "players_public_insert" ON public.players;
CREATE POLICY "players_public_insert" ON public.players FOR INSERT TO public WITH CHECK (true);

DROP POLICY IF EXISTS "predictions_public_insert" ON public.predictions;
CREATE POLICY "predictions_public_insert" ON public.predictions FOR INSERT TO public WITH CHECK (true);

DROP POLICY IF EXISTS "predictions_public_update" ON public.predictions;
CREATE POLICY "predictions_public_update" ON public.predictions FOR UPDATE TO public USING (true);

DROP POLICY IF EXISTS "banter_comments_public_insert" ON public.banter_comments;
CREATE POLICY "banter_comments_public_insert" ON public.banter_comments FOR INSERT TO public WITH CHECK (true);

DROP POLICY IF EXISTS "banter_comments_public_update" ON public.banter_comments;
CREATE POLICY "banter_comments_public_update" ON public.banter_comments FOR UPDATE TO public USING (true);

DROP POLICY IF EXISTS "rank_history_public_insert" ON public.player_rank_history;
CREATE POLICY "rank_history_public_insert" ON public.player_rank_history FOR INSERT TO public WITH CHECK (true);

DROP POLICY IF EXISTS "rank_history_public_update" ON public.player_rank_history;
CREATE POLICY "rank_history_public_update" ON public.player_rank_history FOR UPDATE TO public USING (true);

-- Real-time
ALTER PUBLICATION supabase_realtime ADD TABLE public.players;
ALTER PUBLICATION supabase_realtime ADD TABLE public.predictions;
ALTER PUBLICATION supabase_realtime ADD TABLE public.banter_comments;
