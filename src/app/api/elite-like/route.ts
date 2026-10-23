import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { sendPushToUser } from '@/lib/push';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY || process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || '';

export async function POST(req: NextRequest) {
  try {
    const { fromUserId, toUserId, score, clientDate } = await req.json();

    if (!fromUserId || !toUserId) {
      return NextResponse.json({ error: 'Missing fromUserId or toUserId' }, { status: 400 });
    }

    const safeScore = Math.max(1, Math.min(100, Math.round(Number(score) || 50)));
    const admin = createClient(supabaseUrl, supabaseKey);

    // Compute today's calendar date string (YYYY-MM-DD)
    const todayStr = clientDate || new Date().toISOString().slice(0, 10);

    // 0. Enforce 1-per-day Elite Like limit on Sender
    const { data: senderProfile } = await admin
      .from('profiles')
      .select('id, full_name, prompts')
      .eq('id', fromUserId)
      .maybeSingle();

    if (senderProfile) {
      const senderPrompts = senderProfile.prompts || [];
      const lastEliteDatePrompt = senderPrompts.find((p: any) => p.question === '_metadata_last_elite_like_date');
      const lastEliteAtPrompt = senderPrompts.find((p: any) => p.question === '_metadata_last_elite_like_at');

      let alreadyUsed = false;
      if (lastEliteDatePrompt?.answer === todayStr) {
        alreadyUsed = true;
      } else if (lastEliteAtPrompt?.answer) {
        const lastAt = new Date(lastEliteAtPrompt.answer);
        const lastAtStr = `${lastAt.getFullYear()}-${String(lastAt.getMonth() + 1).padStart(2, '0')}-${String(lastAt.getDate()).padStart(2, '0')}`;
        if (lastAtStr === todayStr) {
          alreadyUsed = true;
        }
      }

      if (alreadyUsed) {
        return NextResponse.json({
          error: 'Daily limit reached. You can only use 1 Elite Like every 24 hours. Resets at midnight.',
          alreadyUsed: true,
        }, { status: 429 });
      }
    }

    // 1. Record sender's elite like usage in sender's profile prompts
    if (senderProfile) {
      const existingSenderPrompts = senderProfile.prompts || [];
      const updatedSenderPrompts = existingSenderPrompts.filter(
        (p: any) => p.question !== '_metadata_last_elite_like_date' && p.question !== '_metadata_last_elite_like_at'
      );
      updatedSenderPrompts.push({
        question: '_metadata_last_elite_like_date',
        answer: todayStr,
      });
      updatedSenderPrompts.push({
        question: '_metadata_last_elite_like_at',
        answer: new Date().toISOString(),
      });

      await admin
        .from('profiles')
        .update({ prompts: updatedSenderPrompts })
        .eq('id', fromUserId);
    }

    // 2. Insert or update the like record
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

    // 3. Also record in recipient's profile prompts metadata for 100% reliable score retrieval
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
      const senderName = senderProfile?.full_name || 'Someone';

      let notifTitle = '';
      let notifBody = '';
      let notifUrl = '';
      let notifType = 'like';

      if (isMatch) {
        notifTitle = 'Cupid • New Match';
        notifBody = `You and ${senderName} matched`;
        notifUrl = matchId ? `/chat/${matchId}` : '/matches';
        notifType = 'match';
      } else {
        notifTitle = 'Cupid • New Elite Like';
        notifBody = `${senderName} sent you an Elite Like (${safeScore}% interest)`;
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
