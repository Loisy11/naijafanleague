import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@/lib/supabase/server';

export async function POST(req: NextRequest) {
  try {
    const { displayName } = await req.json();

    if (!displayName || typeof displayName !== 'string') {
      return NextResponse.json({ error: 'Display name is required' }, { status: 400 });
    }

    const name = displayName.trim();
    if (name.length < 2 || name.length > 20) {
      return NextResponse.json({ error: 'Name must be 2 to 20 characters' }, { status: 400 });
    }

    const supabase = await createClient();

    // Check uniqueness
    const { data: existing } = await supabase
      .from('solo_predictors')
      .select('id')
      .eq('display_name', name)
      .single();

    if (existing) {
      return NextResponse.json({ error: 'This name is already taken. Please choose another.' }, { status: 409 });
    }

    const { data, error } = await supabase
      .from('solo_predictors')
      .insert({ display_name: name })
      .select('id, display_name')
      .single();

    if (error || !data) {
      console.error('[create-solo] insert error:', error);
      return NextResponse.json({ error: 'Failed to create predictor profile' }, { status: 500 });
    }

    return NextResponse.json({ soloId: data.id, displayName: data.display_name });
  } catch (err) {
    console.error('[create-solo] unexpected error:', err);
    return NextResponse.json({ error: 'Internal server error' }, { status: 500 });
  }
}
