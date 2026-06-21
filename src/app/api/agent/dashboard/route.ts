import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function GET(req: NextRequest) {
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

    // Verify session token
    const { data: session, error: sessionErr } = await supabaseAdmin
      .from('agent_sessions')
      .select('agent_id, expires_at')
      .eq('token', token)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();

    if (sessionErr || !session) {
      return NextResponse.json({ error: 'Unauthorized/Session Expired' }, { status: 401 });
    }

    // Fetch agent details separately to avoid type issues with joins
    const { data: agent, error: agentErr } = await supabaseAdmin
      .from('agents')
      .select('id, name, username, referral_code, profit_percentage')
      .eq('id', session.agent_id)
      .maybeSingle();

    if (agentErr || !agent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 401 });
    }

    // Fetch users referred by this agent
    const { data: users, error: usersErr } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, status, created_at, payment_screenshot, prompts, gender')
      .eq('referred_by', agent.referral_code)
      .order('created_at', { ascending: false });

    if (usersErr) throw usersErr;

    // Parse, calculate earnings, and generate signed URLs for payment screenshots
    const referredUsers = [];
    for (const u of (users || [])) {
      const collegePrompt = (u.prompts || []).find((p: any) => p.question === '_metadata_college');
      const collegeName = collegePrompt ? collegePrompt.answer : 'Unknown College';

      const amountPaidPrompt = (u.prompts || []).find((p: any) => p.question === '_metadata_amount_paid');
      const amountPaid = amountPaidPrompt
        ? Number(amountPaidPrompt.answer) || 0
        : (u.gender === 'male' || u.gender === 'man' ? 99 : 0);

      const earnings = u.status === 'approved'
        ? (amountPaid * Number(agent.profit_percentage)) / 100
        : 0;

      let paymentUrl = u.payment_screenshot;
      if (paymentUrl && !paymentUrl.startsWith('http')) {
        try {
          const { data: signedData } = await supabaseAdmin.storage
            .from('payment-screenshots')
            .createSignedUrl(paymentUrl, 60 * 15);
          paymentUrl = signedData?.signedUrl || paymentUrl;
        } catch (storageErr) {
          console.error('Error signing URL for user', u.id, storageErr);
        }
      }

      referredUsers.push({
        id: u.id,
        full_name: u.full_name,
        college_name: collegeName,
        status: u.status,
        created_at: u.created_at,
        payment_screenshot: paymentUrl,
        amount_paid: amountPaid,
        earnings: Number(earnings.toFixed(2))
      });
    }

    const totalReferrals = referredUsers.length;
    const approvedReferrals = referredUsers.filter(u => u.status === 'approved').length;
    const pendingReferrals = referredUsers.filter(u => u.status === 'pending').length;
    const totalEarnings = referredUsers.reduce((sum, u) => sum + u.earnings, 0);

    return NextResponse.json({
      agent: {
        username: agent.username,
        name: agent.name || agent.username,
        referral_code: agent.referral_code,
        profit_percentage: agent.profit_percentage
      },
      stats: {
        totalReferrals,
        approvedReferrals,
        pendingReferrals,
        totalEarnings: Number(totalEarnings.toFixed(2))
      },
      referredUsers
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
