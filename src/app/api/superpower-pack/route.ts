import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  try {
    const { reference, soloId, playerId } = await req.json();

    if (!reference) {
      return NextResponse.json({ error: 'Reference is required' }, { status: 400 });
    }

    // Verify with Paystack
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY;
    if (!paystackSecret || paystackSecret === 'your-paystack-secret-key-here') {
      return NextResponse.json({ error: 'Payment gateway not configured' }, { status: 500 });
    }

    const verifyRes = await fetch(`https://api.paystack.co/transaction/verify/${encodeURIComponent(reference)}`, {
      headers: { Authorization: `Bearer ${paystackSecret}` },
    });
    const verifyData = await verifyRes.json();

    if (!verifyData.status || verifyData.data?.status !== 'success') {
      return NextResponse.json({ error: 'Payment not verified' }, { status: 400 });
    }

    const amount = verifyData.data?.amount;
    if (amount !== 50000) {
      return NextResponse.json({ error: 'Invalid payment amount' }, { status: 400 });
    }

    const supabase = await createClient();

    // Increment superpowers on solo_predictor
    if (soloId) {
      await supabase.rpc('increment_superpowers', { p_solo_id: soloId });
    }

    // Increment superpowers on player record
    if (playerId) {
      await supabase
        .from('players')
        .update({
          superpower_double_down: supabase.rpc('increment_column', { table: 'players', col: 'superpower_double_down', id: playerId }),
        })
        .eq('id', playerId);
    }

    return NextResponse.json({ success: true });
  } catch (err) {
    console.error('[superpower-pack] error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
