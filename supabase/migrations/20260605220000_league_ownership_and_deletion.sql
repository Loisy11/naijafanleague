-- League Ownership Transfer, Leave League Guard, and Deletion Flow
-- Adds: owner_player_id to leagues, deletion_proposals table, deletion_votes table

-- Step 1: Add owner_player_id to leagues table
ALTER TABLE public.leagues
  ADD COLUMN IF NOT EXISTS owner_player_id uuid REFERENCES public.players(id) ON DELETE SET NULL;

-- Step 2: Create deletion_proposals table
CREATE TABLE IF NOT EXISTS public.deletion_proposals (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  league_id uuid NOT NULL REFERENCES public.leagues(id) ON DELETE CASCADE,
  proposed_by_player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  status text NOT NULL DEFAULT 'pending',
  voting_deadline timestamptz NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  finalized_at timestamptz,
  UNIQUE(league_id)
);

-- Step 3: Create deletion_votes table
CREATE TABLE IF NOT EXISTS public.deletion_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  proposal_id uuid NOT NULL REFERENCES public.deletion_proposals(id) ON DELETE CASCADE,
  player_id uuid NOT NULL REFERENCES public.players(id) ON DELETE CASCADE,
  vote text NOT NULL CHECK (vote IN ('approve', 'reject')),
  voted_at timestamptz NOT NULL DEFAULT now(),
  UNIQUE(proposal_id, player_id)
);

-- Step 4: Indexes
CREATE INDEX IF NOT EXISTS idx_deletion_proposals_league_id ON public.deletion_proposals(league_id);
CREATE INDEX IF NOT EXISTS idx_deletion_votes_proposal_id ON public.deletion_votes(proposal_id);
CREATE INDEX IF NOT EXISTS idx_deletion_votes_player_id ON public.deletion_votes(player_id);
CREATE INDEX IF NOT EXISTS idx_leagues_owner_player_id ON public.leagues(owner_player_id);

-- Step 5: Enable RLS
ALTER TABLE public.deletion_proposals ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.deletion_votes ENABLE ROW LEVEL SECURITY;

-- Step 6: RLS Policies for deletion_proposals
DROP POLICY IF EXISTS "deletion_proposals_public_read" ON public.deletion_proposals;
CREATE POLICY "deletion_proposals_public_read" ON public.deletion_proposals
  FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "deletion_proposals_public_insert" ON public.deletion_proposals;
CREATE POLICY "deletion_proposals_public_insert" ON public.deletion_proposals
  FOR INSERT TO public WITH CHECK (true);

DROP POLICY IF EXISTS "deletion_proposals_public_update" ON public.deletion_proposals;
CREATE POLICY "deletion_proposals_public_update" ON public.deletion_proposals
  FOR UPDATE TO public USING (true);

DROP POLICY IF EXISTS "deletion_proposals_public_delete" ON public.deletion_proposals;
CREATE POLICY "deletion_proposals_public_delete" ON public.deletion_proposals
  FOR DELETE TO public USING (true);

-- Step 7: RLS Policies for deletion_votes
DROP POLICY IF EXISTS "deletion_votes_public_read" ON public.deletion_votes;
CREATE POLICY "deletion_votes_public_read" ON public.deletion_votes
  FOR SELECT TO public USING (true);

DROP POLICY IF EXISTS "deletion_votes_public_insert" ON public.deletion_votes;
CREATE POLICY "deletion_votes_public_insert" ON public.deletion_votes
  FOR INSERT TO public WITH CHECK (true);

-- Step 8: Write policies for leagues (update for ownership transfer and deletion)
DROP POLICY IF EXISTS "leagues_public_update" ON public.leagues;
CREATE POLICY "leagues_public_update" ON public.leagues
  FOR UPDATE TO public USING (true);

DROP POLICY IF EXISTS "leagues_public_delete" ON public.leagues;
CREATE POLICY "leagues_public_delete" ON public.leagues
  FOR DELETE TO public USING (true);

-- Step 9: Write policies for players (update for leave league)
DROP POLICY IF EXISTS "players_public_update" ON public.players;
CREATE POLICY "players_public_update" ON public.players
  FOR UPDATE TO public USING (true);

DROP POLICY IF EXISTS "players_public_delete" ON public.players;
CREATE POLICY "players_public_delete" ON public.players
  FOR DELETE TO public USING (true);

-- Step 10: Real-time for deletion proposals and votes
ALTER PUBLICATION supabase_realtime ADD TABLE public.deletion_proposals;
ALTER PUBLICATION supabase_realtime ADD TABLE public.deletion_votes;
