import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

// Dynamic commission tiers based on agent's performance
function computeEffectiveCommission(approvedFemaleCount: number, totalReferredCount: number): number {
  if (approvedFemaleCount >= 60 && totalReferredCount >= 150) return 50;
  if (approvedFemaleCount >= 40 && totalReferredCount >= 100) return 40;
  if (approvedFemaleCount >= 20) return 30;
  return 20;
}

export async function GET(req: NextRequest) {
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

    // Fetch agent details
    const { data: agent, error: agentErr } = await supabaseAdmin
      .from('agents')
      .select('id, name, username, referral_code, total_withdrawn, upi_id')
      .eq('id', session.agent_id)
      .maybeSingle();

    if (agentErr || !agent) {
      return NextResponse.json({ error: 'Agent not found' }, { status: 401 });
    }

    // Fetch all referred users
    const { data: users, error: usersErr } = await supabaseAdmin
      .from('profiles')
      .select('id, full_name, status, created_at, payment_screenshot, prompts, gender')
      .eq('referred_by', agent.referral_code)
      .order('created_at', { ascending: false });

    if (usersErr) throw usersErr;

    const allUsers = users || [];

    // Compute performance stats for dynamic commission
    const totalReferredCount = allUsers.length;
    const isFemale = (g: string) => {
      const lower = (g || '').toLowerCase();
      return lower === 'female' || lower === 'woman' || lower === 'girl' || lower === 'f';
    };
    const approvedFemaleCount = allUsers.filter(u => u.status === 'approved' && isFemale(u.gender)).length;

    // Compute effective commission rate based on current performance
    const effectiveCommission = computeEffectiveCommission(approvedFemaleCount, totalReferredCount);

    // Build referred users list with earnings
    const referredUsers = [];
    let lifetimeEarnings = 0;

    for (const u of allUsers) {
      const collegePrompt = (u.prompts || []).find((p: any) => p.question === '_metadata_college');
      const collegeName = collegePrompt ? collegePrompt.answer : 'Unknown College';

      const amountPaidPrompt = (u.prompts || []).find((p: any) => p.question === '_metadata_amount_paid');
      const amountPaid = amountPaidPrompt
        ? Number(amountPaidPrompt.answer) || 0
        : (u.gender === 'male' || u.gender === 'man' ? 99 : 0);

      // Use effective (current) commission rate
      const earnings = u.status === 'approved' ? (amountPaid * effectiveCommission) / 100 : 0;
      lifetimeEarnings += earnings;

      let paymentUrl = u.payment_screenshot;
      if (paymentUrl && !paymentUrl.startsWith('http')) {
        try {
          const { data: signedData } = await supabaseAdmin.storage
            .from('payment-screenshots')
            .createSignedUrl(paymentUrl, 60 * 15);
          paymentUrl = signedData?.signedUrl || paymentUrl;
        } catch {
          // keep original url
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

    lifetimeEarnings = Number(lifetimeEarnings.toFixed(2));
    const totalWithdrawn = Number(agent.total_withdrawn || 0);
    const withdrawableBalance = Number(Math.max(0, lifetimeEarnings - totalWithdrawn).toFixed(2));

    // Check if agent has a pending withdrawal request
    const { data: pendingWithdrawal } = await supabaseAdmin
      .from('agent_withdrawals')
      .select('id, amount, status, created_at')
      .eq('agent_id', agent.id)
      .eq('status', 'pending')
      .maybeSingle();

    // Determine next commission tier info
    let nextTierInfo = null;
    if (approvedFemaleCount < 20) {
      nextTierInfo = { nextRate: 30, needFemales: 20 - approvedFemaleCount, needTotal: null };
    } else if (approvedFemaleCount < 40 || totalReferredCount < 100) {
      nextTierInfo = {
        nextRate: 40,
        needFemales: Math.max(0, 40 - approvedFemaleCount),
        needTotal: Math.max(0, 100 - totalReferredCount)
      };
    } else if (approvedFemaleCount < 60 || totalReferredCount < 150) {
      nextTierInfo = {
        nextRate: 50,
        needFemales: Math.max(0, 60 - approvedFemaleCount),
        needTotal: Math.max(0, 150 - totalReferredCount)
      };
    }

    const totalApproved = allUsers.filter(u => u.status === 'approved').length;
    const totalPending = allUsers.filter(u => u.status === 'pending').length;

    return NextResponse.json({
      agent: {
        username: agent.username,
        name: agent.name || agent.username,
        referral_code: agent.referral_code,
        upi_id: agent.upi_id || ''
      },
      stats: {
        totalReferrals: totalReferredCount,
        approvedReferrals: totalApproved,
        pendingReferrals: totalPending,
        approvedFemaleCount,
        effectiveCommission,
        lifetimeEarnings,
        totalWithdrawn,
        withdrawableBalance,
        nextTierInfo
      },
      pendingWithdrawal: pendingWithdrawal || null,
      referredUsers
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
