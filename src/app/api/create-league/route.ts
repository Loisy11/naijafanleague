import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

function generateJoinCode(): string {
  const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let code = '';
  for (let i = 0; i < 6; i++) {
    code += chars[Math.floor(Math.random() * chars.length)];
  }
  return code;
}

export async function POST(req: NextRequest) {
  try {
    const { leagueName, maxPlayers, displayName, countryId, isPremium } = await req.json();

    if (!leagueName || !displayName || !countryId) {
      return NextResponse.json({ error: 'leagueName, displayName, and countryId are required' }, { status: 400 });
    }

    const supabase = await createClient();

    // Get country info
    const { data: country } = await supabase
      .from('countries')
      .select('id, name, flag_emoji')
      .eq('id', countryId)
      .single();

    if (!country) {
      return NextResponse.json({ error: 'Country not found.' }, { status: 404 });
    }

    // Generate unique join code
    let joinCode = generateJoinCode();
    let attempts = 0;
    while (attempts < 5) {
      const { data: existing } = await supabase
        .from('leagues')
        .select('id')
        .eq('join_code', joinCode)
        .single();
      if (!existing) break;
      joinCode = generateJoinCode();
      attempts++;
    }

    // Create the league
    const { data: league, error: leagueError } = await supabase
      .from('leagues')
      .insert({
        name: leagueName.trim(),
        join_code: joinCode,
        creator_name: displayName.trim(),
        is_premium: isPremium ?? false,
        max_players: maxPlayers ?? 10,
      })
      .select('id, name, join_code, is_premium, max_players')
      .single();

    if (leagueError || !league) {
      console.error('[create-league] league insert error:', leagueError);
      return NextResponse.json({ error: 'Failed to create league. Please try again.' }, { status: 500 });
    }

    // Create the creator player
    const { data: player, error: playerError } = await supabase
      .from('players')
      .insert({
        league_id: league.id,
        display_name: displayName.trim(),
        country_id: countryId,
        total_points: 0,
      })
      .select('id, display_name, has_fan_pass, has_unlimited_messages, joined_at')
      .single();

    if (playerError || !player) {
      console.error('[create-league] player insert error:', playerError);
      // Rollback league
      await supabase.from('leagues').delete().eq('id', league.id);
      return NextResponse.json({ error: 'Failed to create player. Please try again.' }, { status: 500 });
    }

    // Set the creator as owner
    await supabase
      .from('leagues')
      .update({ owner_player_id: player.id })
      .eq('id', league.id);

    return NextResponse.json({
      leagueId: league.id,
      leagueName: league.name,
      joinCode: league.join_code,
      playerId: player.id,
      playerName: player.display_name,
      countryId: country.id,
      countryFlag: country.flag_emoji,
      countryName: country.name,
      isCreator: true,
      totalPoints: 0,
      rank: 1,
      totalPlayers: 1,
      hasFanPass: player.has_fan_pass ?? false,
      hasUnlimitedMessages: player.has_unlimited_messages ?? false,
      joinedAt: player.joined_at,
    });
  } catch (err) {
    console.error('[create-league] unexpected error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
