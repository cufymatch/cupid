import { NextRequest, NextResponse } from 'next/server';

async function checkAdmin(req: NextRequest) {
  const { createServerClient } = await import('@supabase/ssr');
  const { cookies } = await import('next/headers');
  const cookieStore = await cookies();

  const authClient = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() { return cookieStore.getAll(); },
        setAll() {}
      },
    }
  );

  const authHeader = req.headers.get('Authorization') || '';
  const token = authHeader.replace('Bearer ', '').trim();

  let user = null;
  if (token) {
    const { data: tokenData } = await authClient.auth.getUser(token);
    user = tokenData?.user || null;
  }
  if (!user) {
    const { data: cookieData } = await authClient.auth.getUser();
    user = cookieData?.user || null;
  }

  const adminEmail = process.env.ADMIN_EMAIL || process.env.NEXT_PUBLIC_ADMIN_EMAIL || 'cupid.livepro@gmail.com';
  if (!user || user.email?.toLowerCase() !== adminEmail.toLowerCase()) {
    return null;
  }
  return user;
}

export async function GET(req: NextRequest) {
  try {
    const adminUser = await checkAdmin(req);
    if (!adminUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { createClient } = await import('@supabase/supabase-js');
    const adminClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const type = req.nextUrl.searchParams.get('type');

    if (type === 'withdrawals') {
      // Fetch all pending withdrawal requests with agent info
      const { data, error } = await adminClient
        .from('agent_withdrawals')
        .select('id, amount, status, created_at, paid_at, agent_id, upi_id, agents(id, name, username, upi_id, referral_code)')
        .eq('status', 'pending')
        .order('created_at', { ascending: true });

      if (error) throw error;
      return NextResponse.json({ withdrawals: data || [] });
    }

    // Default: list all agents with live withdrawable balances — NEVER include password field
    const { data: agentRows, error } = await adminClient
      .from('agents')
      .select('id, name, username, college_name, referral_code, upi_id, profit_percentage, total_withdrawn, created_at')
      .order('created_at', { ascending: false });

    if (error) throw error;

    // Helper: compute commission rate
    const computeEffectiveCommission = (approvedFemaleCount: number, totalReferredCount: number): number => {
      if (approvedFemaleCount >= 60 && totalReferredCount >= 150) return 50;
      if (approvedFemaleCount >= 40 && totalReferredCount >= 100) return 40;
      if (approvedFemaleCount >= 20) return 30;
      return 20;
    };

    const isFemale = (g: string) => {
      const lower = (g || '').toLowerCase();
      return lower === 'female' || lower === 'woman' || lower === 'girl' || lower === 'f';
    };

    // Fetch all profiles once and group by referral code
    const { data: allProfiles } = await adminClient
      .from('profiles')
      .select('referred_by, status, gender, prompts');

    const profilesByCode: Record<string, any[]> = {};
    for (const p of allProfiles || []) {
      if (!p.referred_by) continue;
      if (!profilesByCode[p.referred_by]) profilesByCode[p.referred_by] = [];
      profilesByCode[p.referred_by].push(p);
    }

    const agents = (agentRows || []).map(ag => {
      const referred = profilesByCode[ag.referral_code] || [];
      const approvedFemaleCount = referred.filter(u => u.status === 'approved' && isFemale(u.gender)).length;
      const effectiveCommission = computeEffectiveCommission(approvedFemaleCount, referred.length);

      let lifetimeEarnings = 0;
      for (const u of referred) {
        if (u.status !== 'approved') continue;
        const amountPaidPrompt = (u.prompts || []).find((p: any) => p.question === '_metadata_amount_paid');
        const amountPaid = amountPaidPrompt
          ? Number(amountPaidPrompt.answer) || 0
          : (u.gender === 'male' || u.gender === 'man' ? 99 : 0);
        lifetimeEarnings += (amountPaid * effectiveCommission) / 100;
      }
      lifetimeEarnings = Number(lifetimeEarnings.toFixed(2));
      const totalWithdrawn = Number(ag.total_withdrawn || 0);
      const withdrawableBalance = Number(Math.max(0, lifetimeEarnings - totalWithdrawn).toFixed(2));

      return {
        ...ag,
        lifetimeEarnings,
        withdrawableBalance,
        effectiveCommission,
        totalReferrals: referred.length,
      };
    });

    return NextResponse.json({ agents });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const adminUser = await checkAdmin(req);
    if (!adminUser) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { action, agentId, agentData, withdrawalId } = body;

    const { createClient } = await import('@supabase/supabase-js');
    const adminClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    if (action === 'create') {
      const { name, username, password, college_name, referral_code, upi_id, profit_percentage } = agentData;
      if (!name || !username || !password || !college_name || !referral_code) {
        return NextResponse.json({ error: 'Missing required agent parameters' }, { status: 400 });
      }

      const { data: existingUser } = await adminClient
        .from('agents')
        .select('id')
        .eq('username', username)
        .maybeSingle();
      if (existingUser) {
        return NextResponse.json({ error: 'Agent username already exists' }, { status: 400 });
      }

      const { data: existingCode } = await adminClient
        .from('agents')
        .select('id')
        .eq('referral_code', referral_code)
        .maybeSingle();
      if (existingCode) {
        return NextResponse.json({ error: 'Referral code already exists' }, { status: 400 });
      }

      // Hash agent password before storing
      const { default: bcrypt } = await import('bcryptjs');
      const hashed = await bcrypt.hash(password, 10);

      const { data, error } = await adminClient
        .from('agents')
        .insert({
          name,
          username,
          password: hashed,
          college_name,
          referral_code,
          upi_id: upi_id || null,
          profit_percentage: Number(profit_percentage) || 20,
          total_withdrawn: 0
        })
        .select()
        .single();

      if (error) throw error;
      return NextResponse.json({ success: true, agent: data });

    } else if (action === 'delete') {
      if (!agentId) {
        return NextResponse.json({ error: 'Missing agentId' }, { status: 400 });
      }
      const { error } = await adminClient
        .from('agents')
        .delete()
        .eq('id', agentId);
      if (error) throw error;
      return NextResponse.json({ success: true });

    } else if (action === 'pay_withdrawal') {
      // Admin marks a withdrawal as paid → update total_withdrawn on agent
      if (!withdrawalId) {
        return NextResponse.json({ error: 'Missing withdrawalId' }, { status: 400 });
      }

      // Get withdrawal details
      const { data: withdrawal, error: wErr } = await adminClient
        .from('agent_withdrawals')
        .select('id, agent_id, amount, status')
        .eq('id', withdrawalId)
        .maybeSingle();

      if (wErr || !withdrawal) {
        return NextResponse.json({ error: 'Withdrawal not found' }, { status: 404 });
      }
      if (withdrawal.status !== 'pending') {
        return NextResponse.json({ error: 'Withdrawal already processed' }, { status: 400 });
      }

      // Get agent's current total_withdrawn
      const { data: agent, error: agErr } = await adminClient
        .from('agents')
        .select('total_withdrawn')
        .eq('id', withdrawal.agent_id)
        .single();
      if (agErr || !agent) {
        return NextResponse.json({ error: 'Agent not found' }, { status: 404 });
      }

      // Mark withdrawal as paid
      const { error: updateWErr } = await adminClient
        .from('agent_withdrawals')
        .update({ status: 'paid', paid_at: new Date().toISOString() })
        .eq('id', withdrawalId);
      if (updateWErr) throw updateWErr;

      // Increase agent's total_withdrawn
      const newTotalWithdrawn = Number(agent.total_withdrawn || 0) + Number(withdrawal.amount);
      const { error: updateAgentErr } = await adminClient
        .from('agents')
        .update({ total_withdrawn: newTotalWithdrawn })
        .eq('id', withdrawal.agent_id);
      if (updateAgentErr) throw updateAgentErr;

      return NextResponse.json({ success: true });

    } else {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
