import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { sendPushToUser } from '@/lib/push';

export async function POST(req: NextRequest) {
  try {
    const { recipientId, type, senderName, content, url } = await req.json();

    if (!recipientId || !type) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    // Authenticate session
    const cookieStore = await cookies();
    const authClient = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return cookieStore.getAll(); },
          setAll(cookiesToSet) {
            try {
              cookiesToSet.forEach(({ name, value, options }) =>
                cookieStore.set(name, value, options)
              );
            } catch {}
          }
        },
      }
    );
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 1. Fetch the sender's actual full name from profiles to prevent spoofing
    const { data: me } = await authClient
      .from('profiles')
      .select('full_name')
      .eq('id', user.id)
      .single();
    
    const senderRealName = me?.full_name || 'Someone';

    // 2. Validate that a legitimate connection exists between sender and recipient
    if (type === 'like') {
      const { data: likeExist } = await authClient
        .from('likes')
        .select('id')
        .eq('from_user_id', user.id)
        .eq('to_user_id', recipientId)
        .maybeSingle();
      
      if (!likeExist) {
        return NextResponse.json({ error: 'Forbidden: No like exists from you to this user' }, { status: 403 });
      }
    } else if (type === 'match' || type === 'message' || type === 'unmatch') {
      const { data: matchExist } = await authClient
        .from('matches')
        .select('id')
        .or(`and(user1_id.eq.${user.id},user2_id.eq.${recipientId}),and(user1_id.eq.${recipientId},user2_id.eq.${user.id})`)
        .maybeSingle();

      if (!matchExist) {
        return NextResponse.json({ error: 'Forbidden: No match connection exists' }, { status: 403 });
      }
    }

    let title = '';
    let body = '';
    let targetUrl = url || '/';

    switch (type) {
      case 'like':
        title = 'New Like!';
        body = `${senderRealName} liked your profile. Open Cupid to connect!`;
        targetUrl = '/browse';
        break;
      case 'match':
        title = "YOU MATCHED!";
        body = `You and ${senderRealName} have 36 hours to make the first move.`;
        targetUrl = matchExist ? `/chat/${matchExist.id}` : (url || '/matches');
        break;
      case 'message':
        title = `${senderRealName} sent a message`;
        body = content || 'Sent you a message';
        break;
      case 'unmatch':
        title = 'Connection Closed';
        body = `${senderRealName} unmatched with you.`;
        targetUrl = '/matches';
        break;
      default:
        return NextResponse.json({ error: 'Invalid notification type' }, { status: 400 });
    }

    await sendPushToUser(recipientId, {
      title,
      body,
      url: targetUrl,
      type,
      senderId: user.id,
      senderName: senderRealName
    });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Error in push-notify route:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
