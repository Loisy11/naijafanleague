import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

// Service-role client — bypasses RLS for server-side writes
const supabaseAdmin = createClient(
  process.env.NEXT_PUBLIC_SUPABASE_URL!,
  process.env.SECRET_KEY!
);

// In-memory dedup guard (fast path within the same server instance)
const processedRefs = new Set<string>();

export async function POST(req: NextRequest) {
  // ── 1. Read raw body for HMAC validation ──────────────────────────────────
  const rawBody = await req.text();

  // ── 2. Validate Paystack HMAC-SHA512 signature ────────────────────────────
  const paystackSecret = process.env.PAYSTACK_SECRET_KEY;
  if (!paystackSecret || paystackSecret === 'your-paystack-secret-key-here') {
    console.error('[Webhook] PAYSTACK_SECRET_KEY not configured');
    return NextResponse.json({ error: 'Webhook not configured' }, { status: 500 });
  }

  const signature = req.headers.get('x-paystack-signature');
  if (!signature) {
    console.warn('[Webhook] Missing x-paystack-signature header');
    return NextResponse.json({ error: 'Missing signature' }, { status: 401 });
  }

  const expectedSig = crypto
    .createHmac('sha512', paystackSecret)
    .update(rawBody)
    .digest('hex');

  if (signature !== expectedSig) {
    console.warn('[Webhook] Invalid signature — possible spoofed request');
    return NextResponse.json({ error: 'Invalid signature' }, { status: 401 });
  }

  // ── 3. Parse event ────────────────────────────────────────────────────────
  let event: {
    event: string;
    data?: {
      status: string;
      reference: string;
      amount: number;
      customer?: {
        email?: string;
        first_name?: string;
        last_name?: string;
      };
      metadata?: {
        full_name?: string;
        league_code?: string;
        upgrade_type?: string;
        custom_fields?: Array<{ variable_name: string; value: string }>;
      };
    };
  };

  try {
    event = JSON.parse(rawBody);
  } catch {
    console.error('[Webhook] Failed to parse JSON body');
    return NextResponse.json({ error: 'Invalid JSON' }, { status: 400 });
  }

  // ── 4. Only handle charge.success ─────────────────────────────────────────
  if (event.event !== 'charge.success') {
    return NextResponse.json({ received: true });
  }

  const data = event.data;
  if (!data || data.status !== 'success' || !data.reference) {
    console.warn('[Webhook] charge.success event with non-success status or missing reference');
    return NextResponse.json({ received: true });
  }

  const ref = data.reference.trim();

  // ── 5. In-memory dedup (fast path) ────────────────────────────────────────
  if (processedRefs.has(ref)) {
    return NextResponse.json({ received: true, duplicate: true });
  }

  // ── 6. DB dedup (survives server restarts) ────────────────────────────────
  const { data: existingTx } = await supabaseAdmin
    .from('payment_transactions')
    .select('reference')
    .eq('reference', ref)
    .maybeSingle();

  if (existingTx) {
    processedRefs.add(ref);
    return NextResponse.json({ received: true, duplicate: true });
  }

  // ── 7. Extract metadata ───────────────────────────────────────────────────
  const customFields = data.metadata?.custom_fields ?? [];

  const upgradeType =
    (customFields.find((f) => f.variable_name === 'upgrade_type')?.value ??
      data.metadata?.upgrade_type ??
      'fan-pass') as string;

  const leagueId = customFields.find((f) => f.variable_name === 'league_id')?.value || null;
  const playerId = customFields.find((f) => f.variable_name === 'player_id')?.value || null;
  const amountPaid = data.amount; // in kobo

  // ── 8. Onboarding flow (upgrade_type === 'onboarding') ────────────────────
  if (upgradeType === 'onboarding') {
    try {
      await handleOnboardingPayment(data, ref, amountPaid);
    } catch (err) {
      console.error('[Webhook] Onboarding handler threw:', err);
      // Return 500 so Paystack retries
      return NextResponse.json({ error: 'Onboarding processing failed' }, { status: 500 });
    }

    processedRefs.add(ref);
    console.log(`[Webhook] Onboarding payment processed for ref: ${ref}`);
    return NextResponse.json({ received: true });
  }

  // ── 9. Legacy upgrade flow ────────────────────────────────────────────────
  try {
    if (upgradeType === 'league-premium' && leagueId) {
      const { error } = await supabaseAdmin
        .from('leagues')
        .update({ is_premium: true, max_players: null })
        .eq('id', leagueId);

      if (error) {
        console.error('[Webhook] League premium unlock error:', error);
      }
    } else if (upgradeType === 'fan-pass' && playerId) {
      const { error } = await supabaseAdmin
        .from('players')
        .update({ has_unlimited_messages: true, has_fan_pass: true })
        .eq('id', playerId);

      if (error) {
        console.warn('[Webhook] Fan pass DB update failed:', error);
      }
    } else if (upgradeType === 'banter-unlock' && playerId && leagueId) {
      const { error } = await supabaseAdmin
        .from('players')
        .update({ has_unlimited_messages: true })
        .eq('id', playerId)
        .eq('league_id', leagueId);

      if (error) {
        console.error('[Webhook] Banter unlock error:', error);
      }
    }
  } catch (unlockErr) {
    console.error('[Webhook] Tier unlock threw:', unlockErr);
  }

  // ── 10. Store transaction ─────────────────────────────────────────────────
  const { error: txError } = await supabaseAdmin
    .from('payment_transactions')
    .insert({
      reference: ref,
      upgrade_type: upgradeType,
      status: 'success',
      amount: amountPaid,
      player_id: playerId,
      league_id: leagueId,
      paystack_status: 'success',
      verified_at: new Date().toISOString(),
    });

  if (txError) {
    if (txError.code === '23505') {
      processedRefs.add(ref);
      return NextResponse.json({ received: true, duplicate: true });
    }
    console.error('[Webhook] Failed to store payment transaction:', txError);
    return NextResponse.json({ error: 'Failed to record transaction' }, { status: 500 });
  }

  processedRefs.add(ref);
  console.log(`[Webhook] Successfully processed charge.success for ref: ${ref}, type: ${upgradeType}`);
  return NextResponse.json({ received: true });
}

// ─── Onboarding Payment Handler ───────────────────────────────────────────────

async function handleOnboardingPayment(
  data: {
    status: string;
    reference: string;
    amount: number;
    customer?: { email?: string; first_name?: string; last_name?: string };
    metadata?: {
      full_name?: string;
      league_code?: string;
      upgrade_type?: string;
      custom_fields?: Array<{ variable_name: string; value: string }>;
    };
  },
  ref: string,
  amountPaid: number
) {
  const customFields = data.metadata?.custom_fields ?? [];

  // ── Resolve email ─────────────────────────────────────────────────────────
  const email = data.customer?.email?.trim().toLowerCase() ?? '';
  if (!email) {
    throw new Error('[Onboarding] No email found in webhook payload');
  }

  // ── Resolve name (priority: metadata > Paystack customer name > email prefix) ──
  const metaFullName =
    customFields.find((f) => f.variable_name === 'full_name')?.value?.trim() ||
    data.metadata?.full_name?.trim() ||
    '';

  const paystackCustomerName =
    [data.customer?.first_name, data.customer?.last_name]
      .filter(Boolean)
      .join(' ')
      .trim();

  const emailPrefix = email.split('@')[0];

  const resolvedName = metaFullName || paystackCustomerName || emailPrefix;

  // ── Resolve league_code ───────────────────────────────────────────────────
  const leagueCode =
    customFields.find((f) => f.variable_name === 'league_code')?.value?.trim() ||
    data.metadata?.league_code?.trim() ||
    '';

  // ── Step 1: Verify payment with Paystack API ──────────────────────────────
  const paystackSecret = process.env.PAYSTACK_SECRET_KEY!;
  const verifyRes = await fetch(
    `https://api.paystack.co/transaction/verify/${encodeURIComponent(ref)}`,
    {
      headers: {
        Authorization: `Bearer ${paystackSecret}`,
        'Content-Type': 'application/json',
      },
    }
  );

  if (!verifyRes.ok) {
    throw new Error(`[Onboarding] Paystack verify HTTP error: ${verifyRes.status}`);
  }

  const verifyData = await verifyRes.json();

  if (!verifyData.status || verifyData.data?.status !== 'success') {
    throw new Error(
      `[Onboarding] Payment not confirmed by Paystack: ${verifyData.data?.status ?? 'unknown'}`
    );
  }

  // ── Step 2: User resolution — find or create by email ────────────────────
  const { data: existingUser, error: lookupError } = await supabaseAdmin
    .from('users')
    .select('id, email, name')
    .eq('email', email)
    .maybeSingle();

  if (lookupError) {
    throw new Error(`[Onboarding] User lookup failed: ${lookupError.message}`);
  }

  let userId: string;

  if (!existingUser) {
    // ── Create new user ───────────────────────────────────────────────────
    const { data: newUser, error: createError } = await supabaseAdmin
      .from('users')
      .insert({ email, name: resolvedName })
      .select('id')
      .single();

    if (createError) {
      // Handle race condition: another webhook call may have created the user
      if (createError.code === '23505') {
        // Unique violation — user was just created, fetch it
        const { data: racedUser, error: raceError } = await supabaseAdmin
          .from('users')
          .select('id')
          .eq('email', email)
          .single();

        if (raceError || !racedUser) {
          throw new Error(`[Onboarding] Could not resolve user after race: ${raceError?.message}`);
        }
        userId = racedUser.id;
      } else {
        throw new Error(`[Onboarding] Failed to create user: ${createError.message}`);
      }
    } else {
      userId = newUser.id;
      console.log(`[Onboarding] Created new user: ${userId} (${email})`);
    }
  } else {
    userId = existingUser.id;
    console.log(`[Onboarding] Reusing existing user: ${userId} (${email})`);

    // Update name if it was missing
    if (!existingUser.name && resolvedName) {
      await supabaseAdmin
        .from('users')
        .update({ name: resolvedName, updated_at: new Date().toISOString() })
        .eq('id', userId);
    }
  }

  // ── Step 3: Assign league access if league_code provided ─────────────────
  if (leagueCode) {
    const { error: leagueError } = await supabaseAdmin
      .from('user_leagues')
      .upsert(
        {
          user_id: userId,
          league_id: leagueCode,
          status: 'active',
          joined_at: new Date().toISOString(),
        },
        { onConflict: 'user_id,league_id' }
      );

    if (leagueError) {
      console.error('[Onboarding] Failed to assign league:', leagueError);
      // Non-fatal — user was created, league can be assigned later
    } else {
      console.log(`[Onboarding] Assigned league ${leagueCode} to user ${userId}`);
    }
  }

  // ── Step 4: Store payment transaction ────────────────────────────────────
  const { error: txError } = await supabaseAdmin
    .from('payment_transactions')
    .insert({
      reference: ref,
      upgrade_type: 'onboarding',
      status: 'success',
      amount: amountPaid,
      player_id: userId,
      league_id: leagueCode || null,
      email: email,
      full_name: resolvedName,
      league_code: leagueCode || null,
      onboarding_user_id: userId,
      paystack_status: 'success',
      verified_at: new Date().toISOString(),
    });

  if (txError) {
    if (txError.code === '23505') {
      // Duplicate reference — already processed
      console.warn('[Onboarding] Duplicate reference, skipping transaction insert');
      return;
    }
    throw new Error(`[Onboarding] Failed to store transaction: ${txError.message}`);
  }

  console.log(
    `[Onboarding] Complete — user: ${userId}, email: ${email}, league: ${leagueCode || 'none'}`
  );
}
