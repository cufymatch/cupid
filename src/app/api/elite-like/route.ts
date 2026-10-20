import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendPushToUser } from '@/lib/push';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export async function POST(req: NextRequest) {
  try {
    const { fromUserId, toUserId, score } = await req.json();

    if (!fromUserId || !toUserId) {
      return NextResponse.json({ error: 'Missing fromUserId or toUserId' }, { status: 400 });
    }

    const safeScore = Math.max(1, Math.min(100, Math.round(Number(score) || 50)));
    const admin = createClient(supabaseUrl, supabaseKey);

    // 1. Insert or update the like record
    // Try inserting with elite_score column, if schema has it
    const { error: insertErr } = await admin
      .from('likes')
      .upsert({
        from_user_id: fromUserId,
        to_user_id: toUserId,
        elite_score: safeScore,
      }, { onConflict: 'from_user_id,to_user_id' });

    if (insertErr) {
      // Fallback: If elite_score column doesn't exist on likes table, insert standard like
      await admin
        .from('likes')
        .upsert({
          from_user_id: fromUserId,
          to_user_id: toUserId,
        }, { onConflict: 'from_user_id,to_user_id' });
    }

    // 2. Also record in recipient's profile prompts metadata for 100% reliable score retrieval
    const { data: recipientProfile } = await admin
      .from('profiles')
      .select('prompts')
      .eq('id', toUserId)
      .single();

    if (recipientProfile) {
      const existingPrompts = recipientProfile.prompts || [];
      const metaIndex = existingPrompts.findIndex((p: any) => p.question === '_metadata_elite_likes');
      let eliteMap: { [key: string]: number } = {};

      if (metaIndex >= 0) {
        try {
          eliteMap = JSON.parse(existingPrompts[metaIndex].answer || '{}');
        } catch {
          eliteMap = {};
        }
      }

      eliteMap[fromUserId] = safeScore;

      let updatedPrompts = [...existingPrompts];
      if (metaIndex >= 0) {
        updatedPrompts[metaIndex] = {
          question: '_metadata_elite_likes',
          answer: JSON.stringify(eliteMap),
        };
      } else {
        updatedPrompts.push({
          question: '_metadata_elite_likes',
          answer: JSON.stringify(eliteMap),
        });
      }

      await admin
        .from('profiles')
        .update({ prompts: updatedPrompts })
        .eq('id', toUserId);
    }

    // 3. Check for mutual match
    const { data: mutualLike } = await admin
      .from('likes')
      .select('id')
      .eq('from_user_id', toUserId)
      .eq('to_user_id', fromUserId)
      .maybeSingle();

    let isMatch = false;
    let matchId = null;

    if (mutualLike) {
      const { data: existingMatch } = await admin
        .from('matches')
        .select('id')
        .or(`and(user1_id.eq.${fromUserId},user2_id.eq.${toUserId}),and(user1_id.eq.${toUserId},user2_id.eq.${fromUserId})`)
        .maybeSingle();

      if (existingMatch) {
        isMatch = true;
        matchId = existingMatch.id;
      } else {
        const { data: newMatch } = await admin
          .from('matches')
          .insert({ user1_id: fromUserId, user2_id: toUserId })
          .select('id')
          .single();

        isMatch = true;
        matchId = newMatch?.id || null;
      }
    }

    // 4. Send notifications (Web Push + Realtime Broadcast) to recipient
    try {
      const { data: senderProfile } = await admin
        .from('profiles')
        .select('full_name')
        .eq('id', fromUserId)
        .maybeSingle();
      const senderName = senderProfile?.full_name || 'Someone';

      let notifTitle = '';
      let notifBody = '';
      let notifUrl = '';
      let notifType = 'like';

      if (isMatch) {
        notifTitle = 'Cupid • You Matched! 💕';
        notifBody = `You and ${senderName} liked each other! Start talking on Cupid.`;
        notifUrl = matchId ? `/chat/${matchId}` : '/matches';
        notifType = 'match';
      } else {
        notifTitle = 'Cupid • New Elite Like! ✨';
        notifBody = `${senderName} sent you an Elite Like with ${safeScore}% Interest!`;
        notifUrl = '/matches?tab=likes';
        notifType = 'like';
      }

      // Web Push
      await sendPushToUser(toUserId, {
        title: notifTitle,
        body: notifBody,
        url: notifUrl,
        type: notifType,
        senderId: fromUserId,
        senderName
      });

      // Realtime Broadcast
      await admin.channel(`user_notifications:${toUserId}`).send({
        type: 'broadcast',
        event: 'notify',
        payload: {
          type: notifType,
          title: notifTitle,
          body: notifBody,
          url: notifUrl,
          senderId: fromUserId,
          senderName
        }
      });
    } catch (pushErr) {
      console.error('Error triggering push from elite-like:', pushErr);
    }

    return NextResponse.json({
      success: true,
      score: safeScore,
      isMatch,
      matchId,
    });
  } catch (err: any) {
    console.error('Error processing elite like:', err);
    return NextResponse.json({ error: err.message || 'Server error' }, { status: 500 });
  }
}
