import { NextRequest, NextResponse } from 'next/server';

export async function GET(req: NextRequest) {
  try {
    // 1. Authenticate admin via token or cookies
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
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 2. Use service role key to bypass RLS and fetch ALL profiles or reports
    const { createClient } = await import('@supabase/supabase-js');
    const adminClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const type = req.nextUrl.searchParams.get('type');

    if (type === 'reports') {
      const { data, error } = await adminClient
        .from('reports')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      if (data && data.length > 0) {
        const profileIds = Array.from(new Set(data.flatMap((r: any) => [r.reporter_id, r.reported_id])));
        const { data: profilesData } = await adminClient
          .from('profiles')
          .select('id, full_name, photos, status, prompts')
          .in('id', profileIds);

        const profilesMap = (profilesData || []).reduce((acc: any, p: any) => {
          acc[p.id] = p;
          return acc;
        }, {});

        const enrichedReports = data.map((r: any) => ({
          ...r,
          reporter: profilesMap[r.reporter_id] || { full_name: 'Unknown User', photos: [], status: '', prompts: [] },
          reported: profilesMap[r.reported_id] || { full_name: 'Unknown User', photos: [], status: '', prompts: [] }
        }));

        return NextResponse.json({ reports: enrichedReports });
      }
      return NextResponse.json({ reports: [] });
    } else if (type === 'matches') {
      const userId = req.nextUrl.searchParams.get('userId');
      if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 });

      const { data: matchesData, error: matchesError } = await adminClient
        .from('matches')
        .select('*')
        .or(`user1_id.eq.${userId},user2_id.eq.${userId}`);

      if (matchesError) throw matchesError;

      if (matchesData && matchesData.length > 0) {
        const matchByPartnerId: Record<string, string> = {};
        matchesData.forEach((m: any) => {
          const pid = m.user1_id === userId ? m.user2_id : m.user1_id;
          matchByPartnerId[pid] = m.id;
        });

        const partnerIds = matchesData.map((m: any) => m.user1_id === userId ? m.user2_id : m.user1_id);
        const { data: partners, error: partnersError } = await adminClient
          .from('profiles')
          .select('id, full_name, age, city, gender, photos, prompts')
          .in('id', partnerIds);

        if (partnersError) throw partnersError;
        const enrichedPartners = (partners || []).map((p: any) => ({
          ...p,
          match_id: matchByPartnerId[p.id] || null,
        }));
        return NextResponse.json({ matches: enrichedPartners });
      }
      return NextResponse.json({ matches: [] });
    } else if (type === 'chat') {
      const matchId = req.nextUrl.searchParams.get('matchId');
      if (!matchId) return NextResponse.json({ error: 'Missing matchId' }, { status: 400 });

      // Strictly read-only SELECT — never updates read status or touches user presence
      const { data: messagesData, error: messagesError } = await adminClient
        .from('messages')
        .select('id, match_id, sender_id, content, read, created_at')
        .eq('match_id', matchId)
        .order('created_at', { ascending: true });

      if (messagesError) throw messagesError;
      return NextResponse.json({ messages: messagesData || [] });
    } else {
      const { data, error } = await adminClient
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: false });

      if (error) throw error;

      // Fetch match connections to compute match_count per user
      const { data: matchesData } = await adminClient
        .from('matches')
        .select('user1_id, user2_id');

      const matchCounts: Record<string, number> = {};
      if (matchesData) {
        matchesData.forEach((m: any) => {
          if (m.user1_id) matchCounts[m.user1_id] = (matchCounts[m.user1_id] || 0) + 1;
          if (m.user2_id) matchCounts[m.user2_id] = (matchCounts[m.user2_id] || 0) + 1;
        });
      }

      const enrichedProfiles = (data || []).map((p: any) => ({
        ...p,
        match_count: matchCounts[p.id] || 0,
      }));

      return NextResponse.json({ profiles: enrichedProfiles });
    }
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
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
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const body = await req.json();
    const { action, userId, updates, reportId } = body;

    const { createClient } = await import('@supabase/supabase-js');
    const adminClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    if (action === 'ban') {
      if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 });

      // 1. Fetch existing prompts so we can add suspended metadata
      const { data: profileData } = await adminClient
        .from('profiles')
        .select('prompts')
        .eq('id', userId)
        .single();
      const existingPrompts = (profileData?.prompts || []).filter((p: any) => p.question !== '_metadata_suspended');
      existingPrompts.push({ question: '_metadata_suspended', answer: 'true' });

      // 2. Update status to rejected + mark as suspended
      const { error: updateErr } = await adminClient
        .from('profiles')
        .update({ status: 'rejected', prompts: existingPrompts })
        .eq('id', userId);
      if (updateErr) throw updateErr;

      // 3. Delete matches
      await adminClient
        .from('matches')
        .delete()
        .or(`user1_id.eq.${userId},user2_id.eq.${userId}`);

      // 4. Delete likes
      await adminClient
        .from('likes')
        .delete()
        .or(`from_user_id.eq.${userId},to_user_id.eq.${userId}`);

      // 5. Delete reports against this user
      await adminClient
        .from('reports')
        .delete()
        .eq('reported_id', userId);

      return NextResponse.json({ success: true });

    } else if (action === 'delete_permanent') {
      if (!userId) return NextResponse.json({ error: 'Missing userId' }, { status: 400 });

      // 1. Delete matches
      await adminClient
        .from('matches')
        .delete()
        .or(`user1_id.eq.${userId},user2_id.eq.${userId}`);

      // 2. Delete likes
      await adminClient
        .from('likes')
        .delete()
        .or(`from_user_id.eq.${userId},to_user_id.eq.${userId}`);

      // 3. Delete reports
      await adminClient
        .from('reports')
        .delete()
        .or(`reporter_id.eq.${userId},reported_id.eq.${userId}`);

      // 4. Delete profile itself
      const { error: deleteErr } = await adminClient
        .from('profiles')
        .delete()
        .eq('id', userId);
      if (deleteErr) throw deleteErr;

      return NextResponse.json({ success: true });

    } else if (action === 'dismiss_report') {
      if (!reportId) return NextResponse.json({ error: 'Missing reportId' }, { status: 400 });

      const { error: dismissErr } = await adminClient
        .from('reports')
        .delete()
        .eq('id', reportId);
      if (dismissErr) throw dismissErr;

      return NextResponse.json({ success: true });

    } else {
      // Default: Update profile updates
      if (!userId || !updates) {
        return NextResponse.json({ error: 'Missing userId or updates' }, { status: 400 });
      }

      const { error: updateErr } = await adminClient
        .from('profiles')
        .update(updates)
        .eq('id', userId);
      if (updateErr) throw updateErr;

      return NextResponse.json({ success: true });
    }
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
