import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SECRET_KEY!
);

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const reference = searchParams.get('reference');

    if (!reference || typeof reference !== 'string' || reference.trim() === '') {
      return NextResponse.json(
        { found: false, status: null, error: 'Missing or invalid reference' },
        { status: 400 }
      );
    }

    const ref = reference.trim();

    if (ref.length < 4 || ref.length > 200) {
      return NextResponse.json(
        { found: false, status: null, error: 'Invalid reference format' },
        { status: 400 }
      );
    }

    const { data, error } = await supabaseAdmin
      .from('payment_transactions')
      .select(
        'reference, status, upgrade_type, amount, verified_at, league_id, player_id, email, full_name, league_code, onboarding_user_id'
      )
      .eq('reference', ref)
      .maybeSingle();

    if (error) {
      console.error('check-payment DB error:', error);
      return NextResponse.json(
        { found: false, status: null, error: 'Database error. Please retry.' },
        { status: 500 }
      );
    }

    if (!data) {
      return NextResponse.json({ found: false, status: null });
    }

    // For onboarding payments, also fetch the user record
    let onboardingUser: { id: string; email: string; name: string | null } | null = null;
    if (data.upgrade_type === 'onboarding' && data.onboarding_user_id) {
      const { data: userData } = await supabaseAdmin
        .from('users')
        .select('id, email, name')
        .eq('id', data.onboarding_user_id)
        .maybeSingle();
      onboardingUser = userData ?? null;
    }

    return NextResponse.json({
      found: true,
      status: data.status,
      reference: data.reference,
      upgradeType: data.upgrade_type,
      amount: data.amount,
      verifiedAt: data.verified_at,
      leagueId: data.league_id,
      playerId: data.player_id,
      // Onboarding-specific fields
      email: data.email ?? null,
      fullName: data.full_name ?? null,
      leagueCode: data.league_code ?? null,
      onboardingUserId: data.onboarding_user_id ?? null,
      onboardingUser,
    });
  } catch (err: unknown) {
    console.error('check-payment unhandled error:', err);
    return NextResponse.json(
      { found: false, status: null, error: 'Internal server error.' },
      { status: 500 }
    );
  }
}
