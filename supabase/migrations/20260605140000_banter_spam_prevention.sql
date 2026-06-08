-- Banter spam prevention: enforce 5 comments per player per matchday via RLS
-- Drop the old unrestricted insert policy
DROP POLICY IF EXISTS "banter_comments_public_insert" ON public.banter_comments;

-- Add has_unlimited_messages to players if not present
ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS has_unlimited_messages boolean NOT NULL DEFAULT false;

-- Add a matchday column to banter_comments to scope the per-matchday limit
ALTER TABLE public.banter_comments
  ADD COLUMN IF NOT EXISTS matchday integer NOT NULL DEFAULT 1;

-- Create index for efficient per-player-per-matchday count queries
CREATE INDEX IF NOT EXISTS idx_banter_comments_player_matchday
  ON public.banter_comments(player_id, matchday);

-- RLS policy: allow insert only when the player has fewer than 5 comments this matchday
-- Players with has_unlimited_messages = true on their player record bypass the limit
CREATE POLICY "banter_comments_insert_limit" ON public.banter_comments
  FOR INSERT TO public
  WITH CHECK (
    -- Unlimited players (Fan Pass / has_unlimited_messages) always allowed
    EXISTS (
      SELECT 1 FROM public.players p
      WHERE p.id = player_id
        AND p.has_unlimited_messages = true
    )
    OR
    -- Free tier: count existing comments this matchday must be < 5
    (
      SELECT COUNT(*)
      FROM public.banter_comments bc
      WHERE bc.player_id = player_id
        AND bc.matchday = matchday
    ) < 5
  );
