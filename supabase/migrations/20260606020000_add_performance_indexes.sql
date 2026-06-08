-- Migration: Add performance indexes for real-time subscriptions and leaderboard loads
-- Indexes on payment_transactions(league_id, status), players(league_id), predictions(player_id, match_id)

-- Index on payment_transactions(league_id) for real-time subscription filtering by league
CREATE INDEX IF NOT EXISTS idx_payment_transactions_league_id
  ON public.payment_transactions(league_id);

-- Index on payment_transactions(status) for filtering by payment status
CREATE INDEX IF NOT EXISTS idx_payment_transactions_status
  ON public.payment_transactions(status);

-- Composite index on payment_transactions(league_id, status) for combined filter queries
CREATE INDEX IF NOT EXISTS idx_payment_transactions_league_id_status
  ON public.payment_transactions(league_id, status);

-- Index on players(league_id) for leaderboard queries scoped to a league
CREATE INDEX IF NOT EXISTS idx_players_league_id
  ON public.players(league_id);

-- Index on predictions(player_id) for fetching all predictions by a player
CREATE INDEX IF NOT EXISTS idx_predictions_player_id
  ON public.predictions(player_id);

-- Index on predictions(match_id) for fetching all predictions for a match
CREATE INDEX IF NOT EXISTS idx_predictions_match_id
  ON public.predictions(match_id);

-- Composite index on predictions(player_id, match_id) for upsert and lookup by player+match
CREATE INDEX IF NOT EXISTS idx_predictions_player_id_match_id
  ON public.predictions(player_id, match_id);
