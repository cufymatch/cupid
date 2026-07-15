import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const { matchId, myId, otherId } = await req.json();
    
    if (!matchId || !myId || !otherId) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    const { createClient } = await import('@supabase/supabase-js');
    const { createServerClient } = await import('@supabase/ssr');
    const { cookies } = await import('next/headers');
    
    // 1. Authenticate user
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
    
    const { data: { user } } = await authClient.auth.getUser();
    if (!user || user.id !== myId) {
      return NextResponse.json({ error: 'Unauthorized: Session does not match requested user' }, { status: 401 });
    }
    
    // We use the Service Role Key to bypass any restrictive RLS on deletes
    const dbClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // 1. Delete the match (this also cascades to messages)
    const { error: matchErr } = await dbClient
      .from('matches')
      .delete()
      .eq('id', matchId);
    
    if (matchErr) {
      return NextResponse.json({ error: matchErr.message }, { status: 500 });
    }

    // Get user's name for notification
    let myName = 'Someone';
    try {
      const { data: meProfile } = await dbClient
        .from('profiles')
        .select('full_name')
        .eq('id', myId)
        .single();
      if (meProfile?.full_name) {
        myName = meProfile.full_name;
      }
    } catch (dbErr) {
      console.error('Error fetching unmatching profile name:', dbErr);
    }

    // 2. Delete the mutual likes
    await dbClient
      .from('likes')
      .delete()
      .or(`and(from_user_id.eq.${myId},to_user_id.eq.${otherId}),and(from_user_id.eq.${otherId},to_user_id.eq.${myId})`);

    // Trigger unmatch push notification
    try {
      const { sendPushToUser } = await import('@/lib/push');
      await sendPushToUser(otherId, {
        title: 'Connection Closed 💔',
        body: `${myName} unmatched with you.`,
        url: '/matches'
      });
    } catch (pushErr) {
      console.error('Error sending unmatch push:', pushErr);
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
