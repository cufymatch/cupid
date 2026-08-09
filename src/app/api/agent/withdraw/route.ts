import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function computeEffectiveCommission(approvedFemaleCount: number, totalReferredCount: number): number {
  if (approvedFemaleCount >= 60 && totalReferredCount >= 150) return 50;
  if (approvedFemaleCount >= 40 && totalReferredCount >= 100) return 40;
  if (approvedFemaleCount >= 20) return 30;
  return 20;
}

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

    // Check for already pending withdrawal
    const { data: existing } = await supabaseAdmin
      .from('agent_withdrawals')
      .select('id')
      .eq('agent_id', session.agent_id)
      .eq('status', 'pending')
      .maybeSingle();

    if (existing) {
      return NextResponse.json({ error: 'You already have a pending withdrawal request. Wait for admin to process it.' }, { status: 400 });
    }

    // Parse optional UPI ID from body
    let upi_id = '';
    try {
      const body = await req.json();
      upi_id = (body.upi_id || '').trim();
    } catch {
      // body might be empty – that's fine, we'll fall back to saved UPI
    }

    // Fetch agent details (also get saved upi_id)
    const { data: agent, error: agentErr } = await supabaseAdmin
      .from('agents')
      .select('id, referral_code, total_withdrawn, upi_id')
      .eq('id', session.agent_id)
      .maybeSingle();

    // Fall back to agent's saved UPI ID if none was passed in
    if (!upi_id && agent?.upi_id) {
      upi_id = agent.upi_id;
    }

    if (!upi_id || !upi_id.includes('@')) {
      return NextResponse.json({ error: 'No UPI ID found. Please save your UPI ID in your dashboard first.' }, { status: 400 });
    }

    if (agentErr || !agent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
    }

    // Compute withdrawable balance server-side (cannot trust client)
    const { data: users } = await supabaseAdmin
      .from('profiles')
      .select('status, gender, prompts')
      .eq('referred_by', agent.referral_code);

    const allUsers = users || [];
    const totalCount = allUsers.length;

    const isFemale = (g: string) => {
      const lower = (g || '').toLowerCase();
      return lower === 'female' || lower === 'woman' || lower === 'girl' || lower === 'f';
    };

    const approvedFemaleCount = allUsers.filter(u => u.status === 'approved' && isFemale(u.gender)).length;
    const effectiveCommission = computeEffectiveCommission(approvedFemaleCount, totalCount);

    let lifetimeEarnings = 0;
    for (const u of allUsers) {
      if (u.status !== 'approved') continue;
      const amountPaidPrompt = (u.prompts || []).find((p: any) => p.question === '_metadata_amount_paid');
      const amountPaid = amountPaidPrompt
        ? Number(amountPaidPrompt.answer) || 0
        : (u.gender === 'male' || u.gender === 'man' ? 99 : 0);
      lifetimeEarnings += (amountPaid * effectiveCommission) / 100;
    }

    lifetimeEarnings = Number(lifetimeEarnings.toFixed(2));
    const totalWithdrawn = Number(agent.total_withdrawn || 0);
    const withdrawableBalance = Number(Math.max(0, lifetimeEarnings - totalWithdrawn).toFixed(2));

    if (withdrawableBalance <= 0) {
      return NextResponse.json({ error: 'No balance available to withdraw.' }, { status: 400 });
    }

    // Create withdrawal for the FULL withdrawable balance — no partial withdrawals
    const { data: withdrawal, error: wErr } = await supabaseAdmin
      .from('agent_withdrawals')
      .insert({
        agent_id: agent.id,
        amount: withdrawableBalance,
        status: 'pending',
        upi_id: upi_id
      })
      .select()
      .single();

    if (wErr) throw wErr;

    // Also update the agent's UPI ID for future convenience/pre-fill
    await supabaseAdmin
      .from('agents')
      .update({ upi_id: upi_id })
      .eq('id', agent.id);

    return NextResponse.json({ success: true, withdrawal, amount: withdrawableBalance });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
