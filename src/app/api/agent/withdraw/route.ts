import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: NextRequest) {
  try {
    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace('Bearer ', '').trim();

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

    const { amount } = await req.json();
    if (!amount || Number(amount) <= 0) {
      return NextResponse.json({ error: 'Invalid withdrawal amount' }, { status: 400 });
    }

    // Check for existing pending withdrawal
    const { data: existing } = await supabaseAdmin
      .from('agent_withdrawals')
      .select('id')
      .eq('agent_id', session.agent_id)
      .eq('status', 'pending')
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ error: 'You already have a pending withdrawal request. Wait for it to be processed.' }, { status: 400 });
    }

    // Create withdrawal request
    const { data: withdrawal, error: wErr } = await supabaseAdmin
      .from('agent_withdrawals')
      .insert({
        agent_id: session.agent_id,
        amount: Number(amount),
        status: 'pending'
      })
      .select()
      .single();

    if (wErr) throw wErr;

    return NextResponse.json({ success: true, withdrawal });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
