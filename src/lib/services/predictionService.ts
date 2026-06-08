'use client';

import { createClient } from '@/lib/supabase/client';

export interface MatchRow {
  id: string;
  matchNumber: number;
  teamAId: string;
  teamAName: string;
  teamAFlag: string;
  teamBId: string;
  teamBName: string;
  teamBFlag: string;
  kickoffTime: string;
  stage: string;
  groupLetter: string | null;
  resultA: number | null;
  resultB: number | null;
  isFinal: boolean;
}

export interface PredictionRow {
  id: string;
  playerId: string;
  matchId: string;
  predictedA: number;
  predictedB: number;
  pointsEarned: number;
  submittedAt: string;
}

function isSchemaError(error: any): boolean {
  if (!error) return false;
  if (error.code && typeof error.code === 'string') {
    // 22P02 = invalid input syntax (e.g. non-UUID passed to UUID column) — NOT a schema error
    if (error.code === '22P02') return false;
    const errorClass = error.code.substring(0, 2);
    if (errorClass === '42') return true;
    if (errorClass === '23') return false;
    if (errorClass === '08') return true;
  }
  if (error.message) {
    const schemaErrorPatterns = [
      /relation.*does not exist/i,
      /column.*does not exist/i,
      /function.*does not exist/i,
      /syntax error/i,
      /invalid.*syntax/i,
      /type.*does not exist/i,
      /undefined.*column/i,
      /undefined.*table/i,
      /undefined.*function/i,
    ];
    return schemaErrorPatterns.some((p) => p.test(error.message));
  }
  return false;
}

const UUID_REGEX = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
function isValidUUID(value: string): boolean {
  return UUID_REGEX.test(value);
}

export async function fetchMatchesWithPredictions(
  playerId: string
): Promise<{ matches: MatchRow[]; predictions: PredictionRow[] }> {
  const supabase = createClient();

  // Fetch matches with team info via join
  const { data: matchData, error: matchError } = await supabase
    .from('matches')
    .select(`
      id,
      match_number,
      team_a_id,
      team_b_id,
      kickoff_time,
      stage,
      group_letter,
      result_a,
      result_b,
      is_final,
      team_a:countries!matches_team_a_id_fkey(name, flag_emoji),
      team_b:countries!matches_team_b_id_fkey(name, flag_emoji)
    `)
    .order('match_number', { ascending: true });

  if (matchError) {
    if (isSchemaError(matchError)) {
      console.error('Schema error fetching matches:', matchError.message);
      throw matchError;
    }
    console.log('Error fetching matches:', matchError.message);
    return { matches: [], predictions: [] };
  }

  const matches: MatchRow[] = (matchData || []).map((m: any) => ({
    id: m.id,
    matchNumber: m.match_number,
    teamAId: m.team_a_id,
    teamAName: m.team_a?.name ?? '',
    teamAFlag: m.team_a?.flag_emoji ?? '',
    teamBId: m.team_b_id,
    teamBName: m.team_b?.name ?? '',
    teamBFlag: m.team_b?.flag_emoji ?? '',
    kickoffTime: m.kickoff_time,
    stage: m.stage,
    groupLetter: m.group_letter,
    resultA: m.result_a,
    resultB: m.result_b,
    isFinal: m.is_final,
  }));

  // Guard: if playerId is not a valid UUID, skip predictions query
  if (!isValidUUID(playerId)) {
    console.warn('[predictionService] playerId is not a valid UUID, skipping predictions fetch:', playerId);
    return { matches, predictions: [] };
  }

  // Fetch existing predictions for this player
  const { data: predData, error: predError } = await supabase
    .from('predictions')
    .select('id, player_id, match_id, predicted_a, predicted_b, points_earned, submitted_at')
    .eq('player_id', playerId);

  if (predError) {
    if (isSchemaError(predError)) {
      console.error('Schema error fetching predictions:', predError.message);
      throw predError;
    }
    console.log('Error fetching predictions:', predError.message);
    return { matches, predictions: [] };
  }

  const predictions: PredictionRow[] = (predData || []).map((p: any) => ({
    id: p.id,
    playerId: p.player_id,
    matchId: p.match_id,
    predictedA: p.predicted_a,
    predictedB: p.predicted_b,
    pointsEarned: p.points_earned,
    submittedAt: p.submitted_at,
  }));

  return { matches, predictions };
}

export async function upsertPrediction(
  playerId: string,
  matchId: string,
  predictedA: number,
  predictedB: number
): Promise<PredictionRow | null> {
  if (!isValidUUID(playerId)) {
    console.warn('[predictionService] upsertPrediction: playerId is not a valid UUID:', playerId);
    return null;
  }
  const supabase = createClient();

  const { data, error } = await supabase
    .from('predictions')
    .upsert(
      {
        player_id: playerId,
        match_id: matchId,
        predicted_a: predictedA,
        predicted_b: predictedB,
      },
      { onConflict: 'player_id,match_id' }
    )
    .select('id, player_id, match_id, predicted_a, predicted_b, points_earned, submitted_at')
    .single();

  if (error) {
    if (isSchemaError(error)) {
      console.error('Schema error upserting prediction:', error.message);
      throw error;
    }
    console.log('Error upserting prediction:', error.message);
    return null;
  }

  return data
    ? {
        id: data.id,
        playerId: data.player_id,
        matchId: data.match_id,
        predictedA: data.predicted_a,
        predictedB: data.predicted_b,
        pointsEarned: data.points_earned,
        submittedAt: data.submitted_at,
      }
    : null;
}

export async function upsertManyPredictions(
  playerId: string,
  items: Array<{ matchId: string; predictedA: number; predictedB: number }>
): Promise<PredictionRow[]> {
  if (!isValidUUID(playerId)) {
    console.warn('[predictionService] upsertManyPredictions: playerId is not a valid UUID:', playerId);
    return [];
  }
  const supabase = createClient();

  const rows = items.map((item) => ({
    player_id: playerId,
    match_id: item.matchId,
    predicted_a: item.predictedA,
    predicted_b: item.predictedB,
  }));

  const { data, error } = await supabase
    .from('predictions')
    .upsert(rows, { onConflict: 'player_id,match_id' })
    .select('id, player_id, match_id, predicted_a, predicted_b, points_earned, submitted_at');

  if (error) {
    if (isSchemaError(error)) {
      console.error('Schema error bulk upserting predictions:', error.message);
      throw error;
    }
    console.log('Error bulk upserting predictions:', error.message);
    return [];
  }

  return (data || []).map((p: any) => ({
    id: p.id,
    playerId: p.player_id,
    matchId: p.match_id,
    predictedA: p.predicted_a,
    predictedB: p.predicted_b,
    pointsEarned: p.points_earned,
    submittedAt: p.submitted_at,
  }));
}
