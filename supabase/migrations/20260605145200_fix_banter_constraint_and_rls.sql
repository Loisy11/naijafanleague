-- Fix 1: Drop the unique constraint that limits each player to one banter per match
-- (This was never removed when the 5-message limit was added)
ALTER TABLE public.banter_comments
  DROP CONSTRAINT IF EXISTS banter_comments_player_id_match_id_key;

-- Fix 2: Drop and recreate the RLS insert policy so it correctly counts only
-- the current player's messages for the current match (not all messages globally)
DROP POLICY IF EXISTS "banter_comments_insert_limit" ON public.banter_comments;

CREATE POLICY "banter_comments_insert_limit" ON public.banter_comments
FOR INSERT TO public
WITH CHECK (
  EXISTS (
    SELECT 1 FROM public.players p
    WHERE p.id = banter_comments.player_id
      AND p.has_unlimited_messages = true
  )
  OR
  (
    SELECT COUNT(*)
    FROM public.banter_comments bc
    WHERE bc.player_id = banter_comments.player_id
      AND bc.matchday = banter_comments.matchday
  ) < 5
);
