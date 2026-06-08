-- Fix 1: Drop the original unique constraint that blocks multiple banters per player per match
ALTER TABLE public.banter_comments
  DROP CONSTRAINT IF EXISTS banter_comments_player_id_match_id_key;

-- Fix 2: Fix the RLS insert policy — the self-referential matchday comparison was broken.
-- Use explicit table alias to avoid ambiguity in the COUNT subquery.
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

-- Fix 3: Ensure SELECT policy exists for banter_comments
DROP POLICY IF EXISTS "banter_comments_public_select" ON public.banter_comments;
CREATE POLICY "banter_comments_public_select" ON public.banter_comments
  FOR SELECT TO public USING (true);

-- League invitations table for activity alerts
CREATE TABLE IF NOT EXISTS public.league_invitations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  invited_player_name text NOT NULL,
  invited_by_player_id uuid REFERENCES public.players(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending', 'accepted', 'declined')),
  created_at timestamptz NOT NULL DEFAULT now(),
  responded_at timestamptz
);

ALTER TABLE public.league_invitations ENABLE ROW LEVEL SECURITY;

CREATE POLICY "league_invitations_public_select" ON public.league_invitations
  FOR SELECT TO public USING (true);

CREATE POLICY "league_invitations_public_insert" ON public.league_invitations
  FOR INSERT TO public WITH CHECK (true);

CREATE POLICY "league_invitations_public_update" ON public.league_invitations
  FOR UPDATE TO public USING (true) WITH CHECK (true);

-- League membership_changes log for activity alerts
CREATE TABLE IF NOT EXISTS public.league_activity_log (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  activity_type text NOT NULL, -- 'member_joined', 'member_left', 'ownership_transferred', 'deletion_proposed', 'vote_cast'
  actor_name text,
  details jsonb DEFAULT '{}',
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE public.league_activity_log ENABLE ROW LEVEL SECURITY;

CREATE POLICY "league_activity_log_public_select" ON public.league_activity_log
  FOR SELECT TO public USING (true);

CREATE POLICY "league_activity_log_public_insert" ON public.league_activity_log
  FOR INSERT TO public WITH CHECK (true);

-- RLS policies for deletion_proposals and deletion_votes (if not already present)
DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'deletion_proposals' AND policyname = 'deletion_proposals_public_select'
  ) THEN
    CREATE POLICY "deletion_proposals_public_select" ON public.deletion_proposals
      FOR SELECT TO public USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'deletion_proposals' AND policyname = 'deletion_proposals_public_insert'
  ) THEN
    CREATE POLICY "deletion_proposals_public_insert" ON public.deletion_proposals
      FOR INSERT TO public WITH CHECK (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'deletion_votes' AND policyname = 'deletion_votes_public_select'
  ) THEN
    CREATE POLICY "deletion_votes_public_select" ON public.deletion_votes
      FOR SELECT TO public USING (true);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies WHERE tablename = 'deletion_votes' AND policyname = 'deletion_votes_public_insert'
  ) THEN
    CREATE POLICY "deletion_votes_public_insert" ON public.deletion_votes
      FOR INSERT TO public WITH CHECK (true);
  END IF;
END $$;
