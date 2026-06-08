-- Scoring Engine Migration
-- Adds server-side functions to recalculate all player points in a league
-- after a match result is confirmed, updates rank history, and enables
-- real-time leaderboard refresh via the players table publication.

-- ─────────────────────────────────────────────────────────────────────────────
-- 1. Helper: derive outcome from a score pair
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.get_match_outcome(
  score_a integer,
  score_b integer
)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN score_a > score_b THEN 'home'
    WHEN score_b > score_a THEN 'away'
    ELSE 'draw'
  END;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 2. Core scoring function: points for one prediction vs actual result
--    Scoring rules:
--      Exact score  → 6 pts  (×2 if player owns that country)
--      Correct outcome only → 3 pts  (×2 if player owns that country)
--      Wrong → 0 pts
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.calculate_prediction_points(
  pred_a    integer,
  pred_b    integer,
  result_a  integer,
  result_b  integer,
  owns_team boolean DEFAULT false
)
RETURNS integer
LANGUAGE plpgsql
IMMUTABLE
AS $$
DECLARE
  base_pts  integer := 0;
  multiplier integer := 1;
BEGIN
  IF owns_team THEN
    multiplier := 2;
  END IF;

  IF pred_a = result_a AND pred_b = result_b THEN
    -- Exact score
    base_pts := 6;
  ELSIF public.get_match_outcome(pred_a, pred_b) = public.get_match_outcome(result_a, result_b) THEN
    -- Correct outcome only
    base_pts := 3;
  ELSE
    base_pts := 0;
  END IF;

  RETURN base_pts * multiplier;
END;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 3. Main engine: recalculate all player points in a league for one match
--    Steps:
--      a) Score every prediction for this match
--      b) Recompute each player's total_points from all scored predictions
--      c) Snapshot rank history for this matchday
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.recalculate_league_scores(
  p_match_id  uuid,
  p_league_id uuid
)
RETURNS void
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  v_result_a        integer;
  v_result_b        integer;
  v_team_a_id       uuid;
  v_team_b_id       uuid;
  v_match_number    integer;
  v_matchday        integer;
  rec               RECORD;
  v_pts             integer;
  v_rank            integer;
  v_prev_pts        integer;
  v_pts_gained      integer;
BEGIN
  -- ── Fetch confirmed match result ──────────────────────────────────────────
  SELECT result_a, result_b, team_a_id, team_b_id, match_number
    INTO v_result_a, v_result_b, v_team_a_id, v_team_b_id, v_match_number
    FROM public.matches
   WHERE id = p_match_id
     AND is_final = true;

  IF NOT FOUND THEN
    RAISE NOTICE 'Match % is not final or does not exist — skipping.', p_match_id;
    RETURN;
  END IF;

  -- Use match_number as a proxy for matchday grouping (every match is its own event)
  v_matchday := v_match_number;

  -- ── Step a: Score every prediction for this match ─────────────────────────
  FOR rec IN
    SELECT
      pr.id          AS prediction_id,
      pr.player_id,
      pr.predicted_a,
      pr.predicted_b,
      pl.country_id
    FROM public.predictions pr
    JOIN public.players pl ON pl.id = pr.player_id
   WHERE pr.match_id = p_match_id
     AND pl.league_id = p_league_id
  LOOP
    -- Does this player own one of the teams playing?
    v_pts := public.calculate_prediction_points(
      rec.predicted_a,
      rec.predicted_b,
      v_result_a,
      v_result_b,
      rec.country_id IN (v_team_a_id, v_team_b_id)
    );

    UPDATE public.predictions
       SET points_earned = v_pts
     WHERE id = rec.prediction_id;
  END LOOP;

  -- ── Step b: Recompute total_points for every player in the league ─────────
  UPDATE public.players pl
     SET total_points = (
           SELECT COALESCE(SUM(pr.points_earned), 0)
             FROM public.predictions pr
            WHERE pr.player_id = pl.id
         )
   WHERE pl.league_id = p_league_id;

  -- ── Step c: Snapshot rank history ─────────────────────────────────────────
  v_rank := 0;
  FOR rec IN
    SELECT
      pl.id          AS player_id,
      pl.total_points
    FROM public.players pl
   WHERE pl.league_id = p_league_id
   ORDER BY pl.total_points DESC, pl.joined_at ASC
  LOOP
    v_rank := v_rank + 1;

    -- Points gained this matchday = points earned on this specific match
    SELECT COALESCE(SUM(pr.points_earned), 0)
      INTO v_pts_gained
      FROM public.predictions pr
     WHERE pr.player_id = rec.player_id
       AND pr.match_id  = p_match_id;

    INSERT INTO public.player_rank_history (
      player_id,
      league_id,
      matchday,
      rank_position,
      points_at_matchday,
      points_gained,
      recorded_at
    )
    VALUES (
      rec.player_id,
      p_league_id,
      v_matchday,
      v_rank,
      rec.total_points,
      v_pts_gained,
      now()
    )
    ON CONFLICT (player_id, matchday)
    DO UPDATE SET
      rank_position      = EXCLUDED.rank_position,
      points_at_matchday = EXCLUDED.points_at_matchday,
      points_gained      = EXCLUDED.points_gained,
      recorded_at        = EXCLUDED.recorded_at;
  END LOOP;

  RAISE NOTICE 'Scoring engine: recalculated league % for match % (matchday %).', p_league_id, p_match_id, v_matchday;
END;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 4. Trigger function: fires when a match row is updated with is_final = true
--    Iterates over every league that has predictions for this match and
--    calls recalculate_league_scores for each.
-- ─────────────────────────────────────────────────────────────────────────────
CREATE OR REPLACE FUNCTION public.on_match_result_confirmed()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
AS $$
DECLARE
  league_rec RECORD;
BEGIN
  -- Only act when is_final flips to true and result scores are present
  IF NEW.is_final = true
     AND (OLD.is_final IS DISTINCT FROM true)
     AND NEW.result_a IS NOT NULL
     AND NEW.result_b IS NOT NULL
  THEN
    -- Find all leagues that have players with predictions for this match
    FOR league_rec IN
      SELECT DISTINCT pl.league_id
        FROM public.predictions pr
        JOIN public.players pl ON pl.id = pr.player_id
       WHERE pr.match_id = NEW.id
    LOOP
      PERFORM public.recalculate_league_scores(NEW.id, league_rec.league_id);
    END LOOP;
  END IF;

  RETURN NEW;
END;
$$;

-- ─────────────────────────────────────────────────────────────────────────────
-- 5. Attach trigger to matches table
-- ─────────────────────────────────────────────────────────────────────────────
DROP TRIGGER IF EXISTS trg_match_result_confirmed ON public.matches;
CREATE TRIGGER trg_match_result_confirmed
  AFTER UPDATE ON public.matches
  FOR EACH ROW
  EXECUTE FUNCTION public.on_match_result_confirmed();

-- ─────────────────────────────────────────────────────────────────────────────
-- 6. RLS: allow service-role / anon to UPDATE matches (confirm results)
--    and UPDATE players (scoring engine writes total_points)
-- ─────────────────────────────────────────────────────────────────────────────
DROP POLICY IF EXISTS "matches_public_update" ON public.matches;
CREATE POLICY "matches_public_update"
  ON public.matches
  FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

DROP POLICY IF EXISTS "players_public_update" ON public.players;
CREATE POLICY "players_public_update"
  ON public.players
  FOR UPDATE
  TO public
  USING (true)
  WITH CHECK (true);

-- ─────────────────────────────────────────────────────────────────────────────
-- 7. Ensure player_rank_history is in the realtime publication so the
--    leaderboard can subscribe to rank changes
-- ─────────────────────────────────────────────────────────────────────────────
DO $$
BEGIN
  -- players is already added in the initial migration; add rank_history if missing
  BEGIN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.player_rank_history;
  EXCEPTION WHEN duplicate_object THEN
    NULL; -- already in publication
  END;
END $$;
