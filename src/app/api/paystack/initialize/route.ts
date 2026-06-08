import { NextRequest, NextResponse } from 'next/server';

/**
 * POST /api/paystack/initialize
 *
 * Accepts: { email, full_name, league_code? }
 * Returns: { authorization_url, reference, access_code }
 *
 * Does NOT create any user — that happens only after webhook confirms payment.
 */
export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { email, full_name, league_code } = body as {
      email: string;
      full_name: string;
      league_code?: string;
    };

    // ── Validate inputs ───────────────────────────────────────────────────────
    if (!email || typeof email !== 'string' || !email.includes('@')) {
      return NextResponse.json({ error: 'Valid email is required.' }, { status: 400 });
    }
    if (!full_name || typeof full_name !== 'string' || full_name.trim().length < 2) {
      return NextResponse.json({ error: 'Full name is required (min 2 characters).' }, { status: 400 });
    }

    const paystackSecret = process.env.PAYSTACK_SECRET_KEY;
    if (!paystackSecret || paystackSecret === 'your-paystack-secret-key-here') {
      console.error('[Initialize] PAYSTACK_SECRET_KEY not configured');
      return NextResponse.json(
        { error: 'Payment gateway not configured. Please contact support.' },
        { status: 500 }
      );
    }

    // ── Build Paystack initialization payload ─────────────────────────────────
    // Amount in kobo — ₦1,500 fan-pass price
    const amountKobo = 150000;

    const callbackUrl = `${process.env.NEXT_PUBLIC_SITE_URL}/payment/success`;
    console.log('[Initialize] NEXT_PUBLIC_SITE_URL:', process.env.NEXT_PUBLIC_SITE_URL);
console.log('[Initialize] callback_url:', callbackUrl);

    const paystackPayload = {
      email: email.trim().toLowerCase(),
      amount: amountKobo,
      callback_url: callbackUrl,
      metadata: {
        full_name: full_name.trim(),
        league_code: league_code?.trim() ?? '',
        upgrade_type: 'onboarding',
        custom_fields: [
          {
            display_name: 'Full Name',
            variable_name: 'full_name',
            value: full_name.trim(),
          },
          {
            display_name: 'League Code',
            variable_name: 'league_code',
            value: league_code?.trim() ?? '',
          },
          {
            display_name: 'Upgrade Type',
            variable_name: 'upgrade_type',
            value: 'onboarding',
          },
        ],
      },
    };

    // ── Call Paystack Initialize Transaction API ───────────────────────────────
    const controller = new AbortController();
    const timeoutId = setTimeout(() => controller.abort(), 15000);

    let paystackRes: Response;
    try {
      paystackRes = await fetch('https://api.paystack.co/transaction/initialize', {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${paystackSecret}`,
          'Content-Type': 'application/json',
        },
        body: JSON.stringify(paystackPayload),
        signal: controller.signal,
      });
    } catch (fetchErr: unknown) {
      clearTimeout(timeoutId);
      const isAbort = fetchErr instanceof Error && fetchErr.name === 'AbortError';
      return NextResponse.json(
        {
          error: isAbort
            ? 'Payment gateway timed out. Please try again.' :'Could not reach payment gateway. Please try again.',
        },
        { status: 504 }
      );
    }

    clearTimeout(timeoutId);

    if (!paystackRes.ok) {
      const errText = await paystackRes.text().catch(() => '');
      console.error('[Initialize] Paystack HTTP error:', paystackRes.status, errText);
      return NextResponse.json(
        { error: 'Payment gateway returned an error. Please try again.' },
        { status: 502 }
      );
    }

    const paystackData = await paystackRes.json();

    if (!paystackData.status || !paystackData.data?.authorization_url) {
      console.error('[Initialize] Unexpected Paystack response:', paystackData);
      return NextResponse.json(
        { error: 'Could not initialize payment. Please try again.' },
        { status: 502 }
      );
    }

    console.log('[Initialize] Paystack response:', {
  authorization_url: paystackData.data.authorization_url,
  reference: paystackData.data.reference,
});

    return NextResponse.json({
      success: true,
      authorization_url: paystackData.data.authorization_url,
      reference: paystackData.data.reference,
      access_code: paystackData.data.access_code,
    });
  } catch (err: unknown) {
    console.error('[Initialize] Unhandled error:', err);
    return NextResponse.json({ error: 'Internal server error.' }, { status: 500 });
  }
}
