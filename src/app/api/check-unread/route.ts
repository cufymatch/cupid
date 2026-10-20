import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: 'Missing userId' }, { status: 400 });
    }

    // 1. Fetch user matches
    const { data: myMatches } = await supabaseAdmin
      .from('matches')
      .select('id, user1_id, user2_id, created_at')
      .or(`user1_id.eq.${userId},user2_id.eq.${userId}`)
      .order('created_at', { ascending: false });

    const matchIds = myMatches ? myMatches.map(m => m.id) : [];

    // 2. Fetch unread messages
    let unreadMessages: any[] = [];
    if (matchIds.length > 0) {
      const { data: msgs } = await supabaseAdmin
        .from('messages')
        .select('id, match_id, sender_id, content, created_at')
        .in('match_id', matchIds)
        .neq('sender_id', userId)
        .eq('read', false)
        .order('created_at', { ascending: false })
        .limit(10);

      if (msgs && msgs.length > 0) {
        const senderIds = Array.from(new Set(msgs.map(m => m.sender_id)));
        const { data: senders } = await supabaseAdmin
          .from('profiles')
          .select('id, full_name')
          .in('id', senderIds);
        
        const senderMap = new Map((senders || []).map(s => [s.id, s.full_name]));

        unreadMessages = msgs.map(m => {
          let text = m.content;
          if (text.startsWith('sticker:')) text = 'Sent you a sticker';
          try {
            const parsed = JSON.parse(text);
            if (parsed.text) text = parsed.text;
          } catch {}

          return {
            id: m.id,
            matchId: m.match_id,
            senderId: m.sender_id,
            senderName: senderMap.get(m.sender_id) || 'Someone',
            content: text,
            createdAt: m.created_at
          };
        });
      }
    }

    // 3. Fetch latest likes
    const { data: rawLikes } = await supabaseAdmin
      .from('likes')
      .select('id, from_user_id, created_at')
      .eq('to_user_id', userId)
      .order('created_at', { ascending: false })
      .limit(5);

    let latestLikes: any[] = [];
    if (rawLikes && rawLikes.length > 0) {
      const fromIds = Array.from(new Set(rawLikes.map(l => l.from_user_id)));
      const { data: likers } = await supabaseAdmin
        .from('profiles')
        .select('id, full_name')
        .in('id', fromIds);

      const likerMap = new Map((likers || []).map(l => [l.id, l.full_name]));

      latestLikes = rawLikes.map(l => ({
        id: l.id,
        senderId: l.from_user_id,
        senderName: likerMap.get(l.from_user_id) || 'Someone',
        createdAt: l.created_at
      }));
    }

    // 4. Fetch latest matches
    let latestMatches: any[] = [];
    if (myMatches && myMatches.length > 0) {
      const otherUserIds = myMatches.map(m => m.user1_id === userId ? m.user2_id : m.user1_id);
      const { data: partners } = await supabaseAdmin
        .from('profiles')
        .select('id, full_name')
        .in('id', otherUserIds);

      const partnerMap = new Map((partners || []).map(p => [p.id, p.full_name]));

      latestMatches = myMatches.slice(0, 5).map(m => {
        const partnerId = m.user1_id === userId ? m.user2_id : m.user1_id;
        return {
          id: m.id,
          partnerId,
          partnerName: partnerMap.get(partnerId) || 'Someone',
          createdAt: m.created_at
        };
      });
    }

    return NextResponse.json({
      success: true,
      messages: unreadMessages,
      likes: latestLikes,
      matches: latestMatches
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
