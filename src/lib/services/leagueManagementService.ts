'use client';
import { createClient } from '@/lib/supabase/client';

const supabase = createClient();

/** Returns true if the leagueId is a mock/non-UUID identifier (e.g. "league-K7DYYJ") */
export function isMockLeagueId(leagueId: string): boolean {
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  return !uuidRegex.test(leagueId);
}

export interface LeagueMember {
  id: string;
  display_name: string;
  total_points: number;
  joined_at: string;
}

export interface DeletionProposal {
  id: string;
  league_id: string;
  proposed_by_player_id: string;
  status: string;
  voting_deadline: string;
  created_at: string;
  finalized_at: string | null;
}

export interface DeletionVote {
  id: string;
  proposal_id: string;
  player_id: string;
  vote: 'approve' | 'reject';
  voted_at: string;
}

/** Fetch all members of a league */
export async function fetchLeagueMembers(leagueId: string): Promise<LeagueMember[]> {
  if (isMockLeagueId(leagueId)) {
    return [];
  }
  const { data, error } = await supabase
    .from('players')
    .select('id, display_name, total_points, joined_at')
    .eq('league_id', leagueId)
    .order('total_points', { ascending: false });
  if (error) throw error;
  return data ?? [];
}

/** Transfer ownership: set owner_player_id on league */
export async function transferOwnership(leagueId: string, newOwnerPlayerId: string): Promise<void> {
  const { error } = await supabase
    .from('leagues')
    .update({ owner_player_id: newOwnerPlayerId })
    .eq('id', leagueId);
  if (error) throw error;
}

/** Remove a player from a league (leave) */
export async function leaveLeague(leagueId: string, playerId: string): Promise<void> {
  const { error } = await supabase
    .from('players')
    .delete()
    .eq('id', playerId)
    .eq('league_id', leagueId);
  if (error) throw error;
}

/** Remove a member from a league (creator-only kick) */
export async function removeMember(leagueId: string, targetPlayerId: string): Promise<void> {
  const { error } = await supabase
    .from('players')
    .delete()
    .eq('id', targetPlayerId)
    .eq('league_id', leagueId);
  if (error) throw error;
}

/** Check if there are any open/active predictions for a league */
export async function hasActivePredictions(leagueId: string): Promise<boolean> {
  if (isMockLeagueId(leagueId)) return false;

  // Step 1: get all player IDs in this league
  const { data: leaguePlayers, error: playersError } = await supabase
    .from('players')
    .select('id')
    .eq('league_id', leagueId);

  if (playersError || !leaguePlayers || leaguePlayers.length === 0) return false;

  const playerIds = leaguePlayers.map((p) => p.id);

  // Step 2: get all match IDs predicted by these players
  const { data: playerPredictions, error: predError } = await supabase
    .from('predictions')
    .select('match_id')
    .in('player_id', playerIds);

  if (predError || !playerPredictions || playerPredictions.length === 0) return false;

  const matchIds = [...new Set(playerPredictions.map((p) => p.match_id))];

  // Step 3: check if any of those matches are not yet finalized
  const { data: openMatches, error: matchError } = await supabase
    .from('matches')
    .select('id')
    .in('id', matchIds)
    .eq('is_final', false)
    .limit(1);

  if (matchError) return false;
  return (openMatches?.length ?? 0) > 0;
}

/** Get the current deletion proposal for a league */
export async function getDeletionProposal(leagueId: string): Promise<DeletionProposal | null> {
  const { data, error } = await supabase
    .from('deletion_proposals')
    .select('*')
    .eq('league_id', leagueId)
    .maybeSingle();
  if (error) throw error;
  return data;
}

/** Create a deletion proposal */
export async function createDeletionProposal(
  leagueId: string,
  proposedByPlayerId: string,
  votingHours: number
): Promise<DeletionProposal> {
  const deadline = new Date(Date.now() + votingHours * 3600 * 1000).toISOString();
  const { data, error } = await supabase
    .from('deletion_proposals')
    .insert({
      league_id: leagueId,
      proposed_by_player_id: proposedByPlayerId,
      status: 'pending',
      voting_deadline: deadline,
    })
    .select()
    .single();
  if (error) throw error;
  return data;
}

/** Cancel/delete a deletion proposal */
export async function cancelDeletionProposal(proposalId: string): Promise<void> {
  const { error } = await supabase
    .from('deletion_proposals')
    .delete()
    .eq('id', proposalId);
  if (error) throw error;
}

/** Get all votes for a proposal */
export async function getDeletionVotes(proposalId: string): Promise<DeletionVote[]> {
  const { data, error } = await supabase
    .from('deletion_votes')
    .select('*')
    .eq('proposal_id', proposalId);
  if (error) throw error;
  return data ?? [];
}

/** Cast a vote */
export async function castDeletionVote(
  proposalId: string,
  playerId: string,
  vote: 'approve' | 'reject'
): Promise<void> {
  const { error } = await supabase
    .from('deletion_votes')
    .insert({ proposal_id: proposalId, player_id: playerId, vote });
  if (error) throw error;
}

/** Permanently delete a league and all related data */
export async function deleteLeague(leagueId: string): Promise<void> {
  const { error } = await supabase
    .from('leagues')
    .delete()
    .eq('id', leagueId);
  if (error) throw error;
}

/** Get league name */
export async function getLeagueName(leagueId: string): Promise<string> {
  const { data, error } = await supabase
    .from('leagues')
    .select('name')
    .eq('id', leagueId)
    .single();
  if (error) throw error;
  return data.name;
}
