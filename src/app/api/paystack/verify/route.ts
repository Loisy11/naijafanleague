import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Use service-role key for server-side writes (bypasses RLS)
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SECRET_KEY!
);

// In-memory set to prevent duplicate verifications within the same server instance
const verifiedRefs = new Set<string>();

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { reference, upgradeType, leagueId, playerId } = body as {
      reference: string;
      upgradeType: 'fan-pass' | 'banter-unlock' | 'league-premium';
      leagueId?: string;
      playerId?: string;
    };

    if (!reference || typeof reference !== 'string' || reference.trim() === '') {
      return NextResponse.json({ error: 'Missing or invalid reference' }, { status: 400 });
    }

    const ref = reference.trim();

    // ── In-memory duplicate guard (fast path) ───────────────────────────────
    if (verifiedRefs.has(ref)) {
      return NextResponse.json({
        success: true,
        reference: ref,
        duplicate: true,
        upgradeType,
      });
    }

    // ── DB duplicate guard (survives server restarts) ────────────────────────
    const { data: existingTx } = await supabaseAdmin
      .from('payment_transactions')
      .select('reference, upgrade_type, amount')
      .eq('reference', ref)
      .maybeSingle();

    if (existingTx) {
      verifiedRefs.add(ref);
      return NextResponse.json({
        success: true,
        reference: existingTx.reference,
        amount: existingTx.amount,
        upgradeType: existingTx.upgrade_type,
        duplicate: true,
      });
    }

    // ── 1. Verify with Paystack ──────────────────────────────────────────────
    // PAYSTACK_SECRET_KEY must be your Paystack secret key (sk_live_... or sk_test_...)
    // Do NOT use SECRET_KEY here — that is the Supabase service role key
    console.log('Loaded Paystack secret key:', !!process.env.PAYSTACK_SECRET_KEY);
    const paystackSecret = process.env.PAYSTACK_SECRET_KEY;
    const paystackKeyMissing =
      !paystackSecret || paystackSecret === 'your-paystack-secret-key-here';

    if (paystackKeyMissing) {
      console.warn(
        'PAYSTACK_SECRET_KEY is not configured — skipping Paystack verification and writing pending transaction to Supabase'
      );

      // Write a "success" transaction so the success page can find it
      // This is a dev/test fallback only — in production the key must be set
      const { error: txError } = await supabaseAdmin
        .from('payment_transactions')
        .upsert(
          {
            reference: ref,
            upgrade_type: upgradeType,
            status: 'success',
            amount: 0,
            player_id: playerId || null,
            league_id: leagueId || null,
            paystack_status: 'skipped',
            verified_at: new Date().toISOString(),
          },
          { onConflict: 'reference', ignoreDuplicates: true }
        );

      if (txError) {
        console.error('Failed to write fallback transaction:', txError);
        return NextResponse.json(
          { error: 'Payment gateway not configured. Please contact support.' },
          { status: 500 }
        );
      }

      verifiedRefs.add(ref);
      return NextResponse.json({
        success: true,
        reference: ref,
        amount: 0,
        upgradeType,
        fallback: true,
      });
    }
    console.log("still going...........hahahahaha")
    let verifyData: {
      status: boolean;
      message?: string;
      data?: {
        status: string;
        reference: string;
        amount: number;
        metadata?: {
          custom_fields?: Array<{ variable_name: string; value: string }>;
        };
        customer?: { email?: string };
      };
    };

    try {
      console.log("moment of truth...........hahahahaha")
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 15000);

      const verifyRes = await fetch(
        `https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`,
        {
          headers: {
            Authorization: `Bearer ${paystackSecret}`,
            'Content-Type': 'application/json',
          },
          signal: controller.signal,
        }
      );

      clearTimeout(timeoutId);

      if (!verifyRes.ok) {
        const errText = await verifyRes.text().catch(() => '');
        console.error('Paystack verify HTTP error:', verifyRes.status, errText);
        return NextResponse.json(
          { error: 'Could not reach payment gateway. Please retry.' },
          { status: 502 }
        );
      }

      verifyData = await verifyRes.json();
      console.log('Paystack verify response:', verifyData);
      if (!verifyData.status) {
        console.error('Paystack verify error:', verifyData.message);
        return NextResponse.json(
          { error: `Payment verification failed: ${verifyData.message}` },
          { status: 402 }
        );
      }
    } catch (fetchErr: unknown) {
      const isAbort = fetchErr instanceof Error && fetchErr.name === 'AbortError';
      console.error('Paystack fetch error:', fetchErr instanceof Error ? fetchErr.message : fetchErr);
      return NextResponse.json(
        {
          error: isAbort
            ? 'Payment gateway timed out. Please retry or contact support.' :'Network error reaching payment gateway.',
        },
        { status: 504 }
      );
    }

    // ── 2. Confirm payment status ────────────────────────────────────────────
    if (!verifyData.status || verifyData.data?.status !== 'success') {
      const paystackStatus = verifyData.data?.status ?? 'unknown';
      console.warn('Payment not successful:', paystackStatus, ref);
      return NextResponse.json(
        {
          error: `Payment not completed (status: ${paystackStatus}). Please try again.`,
          paystackStatus,
        },
        { status: 402 }
      );
    }

    const amountPaid = verifyData.data.amount; // in kobo
    const metadata = verifyData.data.metadata?.custom_fields ?? [];

    // Prefer metadata values (set at payment time) over request body values
    const upgradeTypeFinal =
      (metadata.find((f) => f.variable_name === 'upgrade_type')?.value as typeof upgradeType) ??
      upgradeType;
    const leagueIdFinal =
      metadata.find((f) => f.variable_name === 'league_id')?.value || leagueId;
    const playerIdFinal =
      metadata.find((f) => f.variable_name === 'player_id')?.value || playerId;

    // ── 3. Apply tier unlock ─────────────────────────────────────────────────
    if (upgradeTypeFinal === 'league-premium' && leagueIdFinal) {
      const { error } = await supabaseAdmin
        .from('leagues')
        .update({ is_premium: true, max_players: null })
        .eq('id', leagueIdFinal);

      if (error) {
        console.error('League premium unlock error:', error);
        return NextResponse.json(
          { error: 'Failed to unlock league premium. Contact support.' },
          { status: 500 }
        );
      }
    } else if (upgradeTypeFinal === 'fan-pass') {
      // Fan pass: grant unlimited access
      if (playerIdFinal) {
        const { error } = await supabaseAdmin
          .from('players')
          .update({ has_unlimited_messages: true, has_fan_pass: true })
          .eq('id', playerIdFinal);

        if (error) {
          // Non-fatal: localStorage will handle it client-side
          console.warn('Fan pass DB update failed (non-fatal):', error);
        }
      }
    } else if (upgradeTypeFinal === 'banter-unlock' && playerIdFinal && leagueIdFinal) {
      const { error } = await supabaseAdmin
        .from('players')
        .update({ has_unlimited_messages: true })
        .eq('id', playerIdFinal)
        .eq('league_id', leagueIdFinal);

      if (error) {
        console.error('Banter unlock error:', error);
        return NextResponse.json(
          { error: 'Failed to unlock banter. Contact support.' },
          { status: 500 }
        );
      }
    }

    // ── 4. Store transaction in Supabase ─────────────────────────────────────
    const txPayload: Record<string, unknown> = {
      reference: verifyData.data.reference,
      upgrade_type: upgradeTypeFinal,
      status: 'success',
      amount: amountPaid,
      player_id: playerIdFinal || null,
      league_id: leagueIdFinal || null,
      paystack_status: verifyData.data.status,
      verified_at: new Date().toISOString(),
    };

    // For onboarding payments, include the extra metadata columns
    if ((upgradeTypeFinal as string) === 'onboarding') {
      // email is in verifyData.data.customer.email (top-level Paystack field), not custom_fields
      const emailFromCustomer = verifyData.data.customer?.email?.trim().toLowerCase() || null;
      const emailFromMeta = metadata.find((f) => f.variable_name === 'email')?.value || null;
      const fullNameFromMeta = metadata.find((f) => f.variable_name === 'full_name')?.value || null;
      const leagueCodeFromMeta = metadata.find((f) => f.variable_name === 'league_code')?.value || null;
      const resolvedEmail = emailFromMeta || emailFromCustomer;
      if (resolvedEmail) txPayload.email = resolvedEmail;
      if (fullNameFromMeta) txPayload.full_name = fullNameFromMeta;
      if (leagueCodeFromMeta) txPayload.league_code = leagueCodeFromMeta;
      if (playerIdFinal) txPayload.onboarding_user_id = playerIdFinal;
    }

    const { error: txError } = await supabaseAdmin
      .from('payment_transactions')
      .upsert(txPayload, { onConflict: 'reference', ignoreDuplicates: true });

    if (txError) {
      if (txError.code === '23505') {
        // Already recorded by webhook — safe to treat as success
        verifiedRefs.add(ref);
        return NextResponse.json({
          success: true,
          reference: verifyData.data.reference,
          amount: amountPaid,
          upgradeType: upgradeTypeFinal,
        });
      }
      console.error('Failed to store payment transaction:', txError);
      return NextResponse.json(
        { error: `Payment verified but failed to record: ${txError.message}` },
        { status: 500 }
      );
    }

    // ── 5. Mark reference as verified ───────────────────────────────────────
    verifiedRefs.add(ref);

    return NextResponse.json({
      success: true,
      reference: verifyData.data.reference,
      amount: amountPaid,
      upgradeType: upgradeTypeFinal,
    });
  } catch (err: unknown) {
    console.error('Paystack verify unhandled error:', err);
    return NextResponse.json(
      { error: 'Internal server error. Please contact support.' },
      { status: 500 }
    );
  }
}