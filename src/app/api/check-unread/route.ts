import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseServiceKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabaseAdmin = createClient(supabaseUrl, supabaseServiceKey);

// Coalesce/cache rapid polling from older APKs to protect server CPU & DB quota
const unreadCache = new Map<string, { ts: number; payload: any }>();
const CACHE_TTL_MS = 45_000;

export async function GET(req: NextRequest) {
  try {
    const { searchParams } = new URL(req.url);
    const userId = searchParams.get('userId');

    if (!userId) {
      return NextResponse.json({ error: 'Missing userId' }, { status: 400 });
    }

    const cached = unreadCache.get(userId);
    const now = Date.now();
    if (cached && now - cached.ts < CACHE_TTL_MS) {
      return NextResponse.json(cached.payload, {
        headers: {
          'Cache-Control': 'public, s-maxage=45, stale-while-revalidate=60',
        },
      });
    }

    // 1. Fetch user matches and latest likes in parallel
    const [{ data: myMatches }, { data: rawLikes }] = await Promise.all([
      supabaseAdmin
        .from('matches')
        .select('id, user1_id, user2_id, created_at')
        .or(`user1_id.eq.${userId},user2_id.eq.${userId}`)
        .order('created_at', { ascending: false })
        .limit(50),
      supabaseAdmin
        .from('likes')
        .select('id, from_user_id, created_at')
        .eq('to_user_id', userId)
        .order('created_at', { ascending: false })
        .limit(5),
    ]);

    const matchIds = myMatches ? myMatches.map(m => m.id) : [];

    // 2. Fetch unread messages if user has matches
    const msgsPromise = matchIds.length > 0
      ? supabaseAdmin
          .from('messages')
          .select('id, match_id, sender_id, content, created_at')
          .in('match_id', matchIds)
          .neq('sender_id', userId)
          .eq('read', false)
          .order('created_at', { ascending: false })
          .limit(10)
      : Promise.resolve({ data: [] as any[] });

    const { data: msgs } = await msgsPromise;

    // 3. Batch-fetch all needed profile names in a single query
    const senderIds = (msgs || []).map((m: any) => m.sender_id);
    const fromIds = (rawLikes || []).map((l: any) => l.from_user_id);
    const recentMatches = (myMatches || []).slice(0, 5);
    const partnerIds = recentMatches.map(m => m.user1_id === userId ? m.user2_id : m.user1_id);
    const allProfileIds = Array.from(new Set([...senderIds, ...fromIds, ...partnerIds])).filter(Boolean);

    const { data: profileRows } = allProfileIds.length > 0
      ? await supabaseAdmin.from('profiles').select('id, full_name').in('id', allProfileIds)
      : { data: [] as any[] };

    const nameMap = new Map((profileRows || []).map((p: any) => [p.id, p.full_name]));

    const unreadMessages = (msgs || []).map((m: any) => {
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
        senderName: nameMap.get(m.sender_id) || 'Someone',
        content: text,
        createdAt: m.created_at
      };
    });

    const latestLikes = (rawLikes || []).map((l: any) => ({
      id: l.id,
      senderId: l.from_user_id,
      senderName: nameMap.get(l.from_user_id) || 'Someone',
      createdAt: l.created_at
    }));

    const latestMatches = recentMatches.map((m: any) => {
      const partnerId = m.user1_id === userId ? m.user2_id : m.user1_id;
      return {
        id: m.id,
        partnerId,
        partnerName: nameMap.get(partnerId) || 'Someone',
        createdAt: m.created_at
      };
    });

    const payload = {
      success: true,
      messages: unreadMessages,
      likes: latestLikes,
      matches: latestMatches
    };

    if (unreadCache.size > 1000) {
      unreadCache.clear();
    }
    unreadCache.set(userId, { ts: now, payload });

    return NextResponse.json(payload, {
      headers: {
        'Cache-Control': 'public, s-maxage=25, stale-while-revalidate=30',
      },
    });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
