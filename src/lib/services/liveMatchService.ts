'use client';

import { createClient } from '@/lib/supabase/client';

export interface LiveMatch {
  id: string;
  matchNumber: number;
  teamAName: string;
  teamAFlag: string;
  teamBName: string;
  teamBFlag: string;
  kickoffTime: string;
  stage: string;
  groupLetter: string | null;
  resultA: number | null;
  resultB: number | null;
  isFinal: boolean;
  predictionCount: number;
}

export interface PlayerResult {
  matchId: string;
  teamAName: string;
  teamAFlag: string;
  teamBName: string;
  teamBFlag: string;
  scoreA: number;
  scoreB: number;
  predictedA: number;
  predictedB: number;
  pointsEarned: number;
}

export interface MatchScoreUpdate {
  id: string;
  resultA: number | null;
  resultB: number | null;
  isFinal: boolean;
}

/**
 * Subscribe to real-time match score updates via Supabase Realtime.
 * Calls onUpdate whenever a match row is updated (e.g. result confirmed).
 * Returns an unsubscribe function.
 */
export function subscribeToMatchUpdates(
  onUpdate: (update: MatchScoreUpdate) => void
): () => void {
  const supabase = createClient();

  const channel = supabase
    .channel('match-score-updates')
    .on(
      'postgres_changes',
      {
        event: 'UPDATE',
        schema: 'public',
        table: 'matches',
      },
      (payload) => {
        const row = payload.new as any;
        onUpdate({
          id: row.id,
          resultA: row.result_a ?? null,
          resultB: row.result_b ?? null,
          isFinal: row.is_final ?? false,
        });
      }
    )
    .subscribe();

  return () => {
    supabase.removeChannel(channel);
  };
}

/**
 * Fetch upcoming (non-final) matches for the current matchday with prediction counts
 * for a given league.
 */
export async function fetchUpcomingMatchesWithCounts(leagueId: string): Promise<LiveMatch[]> {
  const supabase = createClient();

  const { data: matchData, error: matchError } = await supabase
    .from('matches')
    .select(`
      id,
      match_number,
      kickoff_time,
      stage,
      group_letter,
      result_a,
      result_b,
      is_final,
      team_a:countries!matches_team_a_id_fkey(name, flag_emoji),
      team_b:countries!matches_team_b_id_fkey(name, flag_emoji)
    `)
    .eq('is_final', false)
    .order('kickoff_time', { ascending: true })
    .limit(6);

  if (matchError) {
    console.error('Error fetching upcoming matches:', matchError.message);
    return [];
  }

  const matches = matchData || [];

  if (matches.length === 0) return [];

  const matchIds = matches.map((m: any) => m.id);

  // Guard: skip prediction count query if leagueId is not a real UUID
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  const countMap: Record<string, number> = {};

  if (uuidRegex.test(leagueId)) {
    // Get prediction counts per match for this league (via players in the league)
    const { data: predData, error: predError } = await supabase
      .from('predictions')
      .select('match_id, player_id, players!inner(league_id)')
      .in('match_id', matchIds)
      .eq('players.league_id', leagueId);

    if (predError) {
      console.error('Error fetching prediction counts:', predError.message);
    }

    (predData || []).forEach((p: any) => {
      countMap[p.match_id] = (countMap[p.match_id] || 0) + 1;
    });
  }

  return matches.map((m: any) => ({
    id: m.id,
    matchNumber: m.match_number,
    teamAName: m.team_a?.name ?? '',
    teamAFlag: m.team_a?.flag_emoji ?? '',
    teamBName: m.team_b?.name ?? '',
    teamBFlag: m.team_b?.flag_emoji ?? '',
    kickoffTime: m.kickoff_time,
    stage: m.stage,
    groupLetter: m.group_letter,
    resultA: m.result_a,
    resultB: m.result_b,
    isFinal: m.is_final,
    predictionCount: countMap[m.id] ?? 0,
  }));
}

/**
 * Fetch recent finalized match results with the player's predictions.
 */
export async function fetchPlayerRecentResults(playerId: string): Promise<PlayerResult[]> {
  // Guard: skip Supabase if playerId is not a real UUID (e.g. mock "player-creator-K7DYYJ")
  const uuidRegex = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
  if (!uuidRegex.test(playerId)) {
    return [];
  }

  const supabase = createClient();

  const { data, error } = await supabase
    .from('predictions')
    .select(`
      match_id,
      predicted_a,
      predicted_b,
      points_earned,
      matches!inner(
        result_a,
        result_b,
        is_final,
        kickoff_time,
        team_a:countries!matches_team_a_id_fkey(name, flag_emoji),
        team_b:countries!matches_team_b_id_fkey(name, flag_emoji)
      )
    `)
    .eq('player_id', playerId)
    .eq('matches.is_final', true)
    .order('matches(kickoff_time)', { ascending: false })
    .limit(5);

  if (error) {
    console.error('Error fetching player results:', error.message);
    return [];
  }

  return (data || []).map((p: any) => ({
    matchId: p.match_id,
    teamAName: p.matches?.team_a?.name ?? '',
    teamAFlag: p.matches?.team_a?.flag_emoji ?? '',
    teamBName: p.matches?.team_b?.name ?? '',
    teamBFlag: p.matches?.team_b?.flag_emoji ?? '',
    scoreA: p.matches?.result_a ?? 0,
    scoreB: p.matches?.result_b ?? 0,
    predictedA: p.predicted_a,
    predictedB: p.predicted_b,
    pointsEarned: p.points_earned,
  }));
}
