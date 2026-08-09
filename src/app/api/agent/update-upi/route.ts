import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace('Bearer ', '').trim() || req.cookies.get('cupid_agent_token')?.value || '';

    if (!token) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // Verify session
    const { data: session, error: sessionErr } = await supabaseAdmin
      .from('agent_sessions')
      .select('agent_id')
      .eq('token', token)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();

    if (sessionErr || !session) {
      return NextResponse.json({ error: 'Unauthorized/Session Expired' }, { status: 401 });
    }

    // Parse UPI ID from body
    let upi_id = '';
    try {
      const body = await req.json();
      upi_id = (body.upi_id || '').trim();
    } catch {
      return NextResponse.json({ error: 'Invalid request body' }, { status: 400 });
    }

    if (!upi_id || !upi_id.includes('@')) {
      return NextResponse.json({ error: 'A valid UPI ID is required (must contain @).' }, { status: 400 });
    }

    // Update agent's UPI ID
    const { error: updateErr } = await supabaseAdmin
      .from('agents')
      .update({ upi_id })
      .eq('id', session.agent_id);

    if (updateErr) throw updateErr;

    return NextResponse.json({ success: true, upi_id });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
