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

  const adminEmail = process.env.NEXT_PUBLIC_ADMIN_EMAIL || 'cupid.livepro@gmail.com';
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

    const { data, error } = await adminClient
      .from('agents')
      .select('*')
      .order('created_at', { ascending: false });

    if (error) throw error;

    return NextResponse.json({ agents: data || [] });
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
    const { action, agentId, agentData } = body;

    const { createClient } = await import('@supabase/supabase-js');
    const adminClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    if (action === 'create') {
      const { name, username, password, college_name, referral_code, profit_percentage } = agentData;
      if (!name || !username || !password || !college_name || !referral_code || profit_percentage === undefined) {
        return NextResponse.json({ error: 'Missing agent parameters' }, { status: 400 });
      }

      // Check if username already exists
      const { data: existingUser } = await adminClient
        .from('agents')
        .select('id')
        .eq('username', username)
        .maybeSingle();

      if (existingUser) {
        return NextResponse.json({ error: 'Agent username already exists' }, { status: 400 });
      }

      // Check if referral code already exists
      const { data: existingCode } = await adminClient
        .from('agents')
        .select('id')
        .eq('referral_code', referral_code)
        .maybeSingle();

      if (existingCode) {
        return NextResponse.json({ error: 'Referral code already exists' }, { status: 400 });
      }

      const { data, error } = await adminClient
        .from('agents')
        .insert({
          name,
          username,
          password,
          college_name,
          referral_code,
          profit_percentage: Number(profit_percentage)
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
    } else {
      return NextResponse.json({ error: 'Invalid action' }, { status: 400 });
    }
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
