import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  try {
    const { predictionId, playerId, leagueId, emoji } = await req.json();

    const validEmojis = ['fire', 'crying_laughing', 'clown', 'eyes'];
    if (!predictionId || !playerId || !leagueId || !validEmojis.includes(emoji)) {
      return NextResponse.json({ error: 'Invalid request' }, { status: 400 });
    }

    const supabase = await createClient();

    // Check if player already reacted
    const { data: existing } = await supabase
      .from('reactions')
      .select('id, emoji')
      .eq('prediction_id', predictionId)
      .eq('player_id', playerId)
      .single();

    if (existing) {
      if (existing.emoji === emoji) {
        // Same emoji — remove reaction
        await supabase.from('reactions').delete().eq('id', existing.id);
      } else {
        // Different emoji — update
        await supabase.from('reactions').update({ emoji }).eq('id', existing.id);
      }
    } else {
      // New reaction
      await supabase.from('reactions').insert({
        prediction_id: predictionId,
        player_id: playerId,
        league_id: leagueId,
        emoji,
      });
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[react] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
