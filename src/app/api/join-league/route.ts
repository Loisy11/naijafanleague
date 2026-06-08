import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  try {
    const { joinCode, displayName, countryId } = await req.json();

    if (!joinCode || !displayName || !countryId) {
      return NextResponse.json({ error: 'joinCode, displayName, and countryId are required' }, { status: 400 });
    }

    const supabase = await createClient();

    // Find the league by join code
    const { data: league, error: leagueError } = await supabase
      .from('leagues')
      .select('id, name, join_code, is_premium, max_players, owner_player_id, invite_expires_at')
      .eq('join_code', joinCode.toUpperCase())
      .single();

    if (leagueError || !league) {
      return NextResponse.json({ error: 'League not found. Check your join code.' }, { status: 404 });
    }

    // Check invite expiry
    if (league.invite_expires_at && new Date(league.invite_expires_at) < new Date()) {
      return NextResponse.json({ error: 'This invite link has expired. Ask the league creator to regenerate it.' }, { status: 410 });
    }

    // Check player count
    const { count: playerCount } = await supabase
      .from('players')
      .select('id', { count: 'exact', head: true })
      .eq('league_id', league.id);

    if (playerCount !== null && playerCount >= league.max_players) {
      return NextResponse.json({ error: 'This league is full.' }, { status: 409 });
    }

    // Check if country is already taken
    const { data: takenCountry } = await supabase
      .from('players')
      .select('id')
      .eq('league_id', league.id)
      .eq('country_id', countryId)
      .single();

    if (takenCountry) {
      return NextResponse.json({ error: 'This country is already taken. Please choose another.' }, { status: 409 });
    }

    // Get country info
    const { data: country } = await supabase
      .from('countries')
      .select('id, name, flag_emoji')
      .eq('id', countryId)
      .single();

    if (!country) {
      return NextResponse.json({ error: 'Country not found.' }, { status: 404 });
    }

    // Create the player
    const { data: player, error: playerError } = await supabase
      .from('players')
      .insert({
        league_id: league.id,
        display_name: displayName.trim(),
        country_id: countryId,
        total_points: 0,
      })
      .select('id, display_name, total_points, has_fan_pass, has_unlimited_messages, joined_at')
      .single();

    if (playerError || !player) {
      console.error('[join-league] player insert error:', playerError);
      return NextResponse.json({ error: 'Failed to join league. Please try again.' }, { status: 500 });
    }

    // Count total players for rank
    const { count: totalPlayers } = await supabase
      .from('players')
      .select('id', { count: 'exact', head: true })
      .eq('league_id', league.id);

    return NextResponse.json({
      leagueId: league.id,
      leagueName: league.name,
      joinCode: league.join_code,
      playerId: player.id,
      playerName: player.display_name,
      countryId: country.id,
      countryFlag: country.flag_emoji,
      countryName: country.name,
      isCreator: false,
      totalPoints: 0,
      rank: totalPlayers ?? 1,
      totalPlayers: totalPlayers ?? 1,
      hasFanPass: player.has_fan_pass ?? false,
      hasUnlimitedMessages: player.has_unlimited_messages ?? false,
      joinedAt: player.joined_at,
    });
  } catch (err) {
    console.error('[join-league] unexpected error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
