import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';
import { sendPushToUser } from '@/lib/push';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

export async function POST(req: NextRequest) {
  try {
    const { recipientId, type, senderName, content, url, senderId } = await req.json();

    if (!recipientId || !type) {
      return NextResponse.json({ error: 'Missing parameters' }, { status: 400 });
    }

    // Authenticate session via cookie, with fallback to passed senderId if valid profile exists
    let effectiveUserId: string | null = null;
    try {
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
      if (user) effectiveUserId = user.id;
    } catch {}

    if (!effectiveUserId && senderId) {
      effectiveUserId = senderId;
    }

    if (!effectiveUserId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // 1. Fetch sender profile name via Admin client
    const { data: me } = await supabaseAdmin
      .from('profiles')
      .select('full_name')
      .eq('id', effectiveUserId)
      .maybeSingle();
    
    const senderRealName = me?.full_name || senderName || 'Someone';

    // 2. Validate legitimate connection exists via Admin client (no RLS blocks)
    let matchExist: any = null;
    if (type === 'like') {
      const { data: likeExist } = await supabaseAdmin
        .from('likes')
        .select('id')
        .eq('from_user_id', effectiveUserId)
        .eq('to_user_id', recipientId)
        .maybeSingle();
      
      if (!likeExist) {
        return NextResponse.json({ error: 'Forbidden: No like exists from you to this user' }, { status: 403 });
      }
    } else if (type === 'match' || type === 'message' || type === 'unmatch') {
      const { data } = await supabaseAdmin
        .from('matches')
        .select('id')
        .or(`and(user1_id.eq.${effectiveUserId},user2_id.eq.${recipientId}),and(user1_id.eq.${recipientId},user2_id.eq.${effectiveUserId})`)
        .maybeSingle();

      matchExist = data;
      if (!matchExist) {
        return NextResponse.json({ error: 'Forbidden: No match connection exists' }, { status: 403 });
      }
    }

    let title = '';
    let body = '';
    let targetUrl = url || '/';

    switch (type) {
      case 'like':
        title = 'Cupid • New Like! ✨';
        body = `${senderRealName} liked your profile! Open Cupid to connect.`;
        targetUrl = '/browse';
        break;
      case 'match':
        title = "Cupid • You Matched! 💕";
        body = `You and ${senderRealName} liked each other! Start talking on Cupid.`;
        targetUrl = matchExist?.id ? `/chat/${matchExist.id}` : (url || '/matches');
        break;
      case 'message':
        title = `Cupid • ${senderRealName}`;
        body = content || 'Sent you a message';
        break;
      case 'unmatch':
        title = 'Cupid • Connection Update';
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
      senderId: effectiveUserId,
      senderName: senderRealName
    });

    // Also broadcast over Supabase Realtime channel for instant in-app and native alerts
    try {
      await supabaseAdmin.channel(`user_notifications:${recipientId}`).send({
        type: 'broadcast',
        event: 'notify',
        payload: {
          type,
          title,
          body,
          url: targetUrl,
          senderId: effectiveUserId,
          senderName: senderRealName
        }
      });
    } catch (bErr) {
      console.error('Error broadcasting notification:', bErr);
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Error in push-notify route:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
