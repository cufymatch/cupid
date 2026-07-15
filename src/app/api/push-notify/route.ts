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
          setAll() {}
        },
      }
    );
    const { data: { user } } = await authClient.auth.getUser();
    if (!user) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    let title = '';
    let body = '';
    let targetUrl = url || '/';

    switch (type) {
      case 'like':
        title = 'New Like! 💖';
        body = `${senderName || 'Someone'} liked your profile. Open Cupid to connect!`;
        targetUrl = '/browse';
        break;
      case 'match':
        title = "It's a Match! 🔗";
        body = `You and ${senderName || 'Someone'} are now connected. Start chatting!`;
        targetUrl = '/matches';
        break;
      case 'message':
        title = `${senderName || 'Someone'} sent a message 💬`;
        body = content || 'Sent you a message';
        break;
      case 'unmatch':
        title = 'Connection Closed 💔';
        body = `${senderName || 'Someone'} unmatched with you.`;
        targetUrl = '/matches';
        break;
      default:
        return NextResponse.json({ error: 'Invalid notification type' }, { status: 400 });
    }

    await sendPushToUser(recipientId, { title, body, url: targetUrl });

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Error in push-notify route:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
