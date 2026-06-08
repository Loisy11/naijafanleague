import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  try {
    const { leagueId, creatorName } = await req.json();

    if (!leagueId || !creatorName) {
      return NextResponse.json({ error: 'leagueId and creatorName are required' }, { status: 400 });
    }

    const supabase = await createClient();

    // Verify creator
    const { data: league, error: leagueError } = await supabase
      .from('leagues')
      .select('id, creator_name')
      .eq('id', leagueId)
      .single();

    if (leagueError || !league) {
      return NextResponse.json({ error: 'League not found' }, { status: 404 });
    }

    if (league.creator_name !== creatorName) {
      return NextResponse.json({ error: 'Only the league creator can regenerate the invite' }, { status: 403 });
    }

    const newExpiry = new Date(Date.now() + 72 * 60 * 60 * 1000).toISOString();

    const { error: updateError } = await supabase
      .from('leagues')
      .update({ invite_expires_at: newExpiry })
      .eq('id', leagueId);

    if (updateError) {
      return NextResponse.json({ error: 'Failed to regenerate invite' }, { status: 500 });
    }

    return NextResponse.json({ newExpiry });
  } catch (err) {
    console.error('[regenerate-invite] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
