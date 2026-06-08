/**
 * POST /api/score-match
 *
 * Confirms a match result and triggers the server-side scoring engine.
 * The DB trigger `trg_match_result_confirmed` fires automatically when
 * `is_final` is set to true, recalculating all player points and rank
 * history for every league that has predictions for this match.
 *
 * Body: { matchId: string; resultA: number; resultB: number }
 */
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const { matchId, resultA, resultB } = body as {
      matchId: string;
      resultA: number;
      resultB: number;
    };

    // ── Validate input ────────────────────────────────────────────────────
    if (!matchId || typeof resultA !== 'number' || typeof resultB !== 'number') {
      return NextResponse.json(
        { error: 'matchId, resultA, and resultB are required.' },
        { status: 400 }
      );
    }

    if (resultA < 0 || resultB < 0) {
      return NextResponse.json(
        { error: 'Scores must be non-negative integers.' },
        { status: 400 }
      );
    }

    const supabase = await createClient();

    // ── Check match exists and is not already final ───────────────────────
    const { data: match, error: fetchError } = await supabase
      .from('matches')
      .select('id, is_final, match_number')
      .eq('id', matchId)
      .maybeSingle();

    if (fetchError) {
      console.error('[score-match] fetch error:', fetchError.message);
      return NextResponse.json({ error: fetchError.message }, { status: 500 });
    }

    if (!match) {
      return NextResponse.json({ error: 'Match not found.' }, { status: 404 });
    }

    if (match.is_final) {
      return NextResponse.json(
        { message: 'Match already finalised. No changes made.', matchId },
        { status: 200 }
      );
    }

    // ── Confirm result — this fires the DB trigger ────────────────────────
    const { error: updateError } = await supabase
      .from('matches')
      .update({
        result_a: resultA,
        result_b: resultB,
        is_final: true,
        result_entered_at: new Date().toISOString(),
      })
      .eq('id', matchId);

    if (updateError) {
      console.error('[score-match] update error:', updateError.message);
      return NextResponse.json({ error: updateError.message }, { status: 500 });
    }

    // ── Fetch updated league standings for the response ───────────────────
    // Find all leagues affected by this match
    const { data: affectedLeagues } = await supabase
      .from('predictions')
      .select('players!inner(league_id)')
      .eq('match_id', matchId);

    const leagueIds = [
      ...new Set(
        (affectedLeagues ?? []).map(
          (row: any) => row.players?.league_id as string
        ).filter(Boolean)
      ),
    ];

    // Fetch updated leaderboards for each affected league
    const leaderboards: Record<string, any[]> = {};
    for (const leagueId of leagueIds) {
      const { data: standings } = await supabase
        .from('players')
        .select('id, display_name, total_points, country_id')
        .eq('league_id', leagueId)
        .order('total_points', { ascending: false });

      leaderboards[leagueId] = standings ?? [];
    }

    return NextResponse.json({
      success: true,
      matchId,
      matchNumber: match.match_number,
      result: { a: resultA, b: resultB },
      affectedLeagues: leagueIds.length,
      leaderboards,
    });
  } catch (err: any) {
    console.error('[score-match] unexpected error:', err);
    return NextResponse.json(
      { error: 'Internal server error.' },
      { status: 500 }
    );
  }
}
