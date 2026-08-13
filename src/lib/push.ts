import { createClient } from '@supabase/supabase-js';
import webpush from 'web-push';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
const vapidPrivateKey = process.env.VAPID_PRIVATE_KEY;

if (vapidPublicKey && vapidPrivateKey) {
  webpush.setVapidDetails(
    'mailto:cupid.livepro@gmail.com',
    vapidPublicKey,
    vapidPrivateKey
  );
}

export async function sendPushNotification(subscription: any, payload: { title: string; body: string; url: string; [key: string]: any }) {
  try {
    await webpush.sendNotification(subscription, JSON.stringify(payload));
    return { success: true };
  } catch (error: any) {
    console.error('Error sending push notification:', error);
    if (error.statusCode === 404 || error.statusCode === 410) {
      return { success: false, expired: true };
    }
    return { success: false, error };
  }
}

export async function sendPushToUser(userId: string, payload: { title: string; body: string; url: string; [key: string]: any }) {
  const { data: subs, error } = await supabase
    .from('push_subscriptions')
    .select('id, subscription')
    .eq('user_id', userId);

  if (error || !subs) {
    console.error('Error fetching push subscriptions:', error);
    return;
  }

  for (const s of subs) {
    const res = await sendPushNotification(s.subscription, payload);
    if (res.expired) {
      // Clean up invalid or expired subscription
      await supabase.from('push_subscriptions').delete().eq('id', s.id);
    }
  }
}
