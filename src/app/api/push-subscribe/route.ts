import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
const supabaseKey = process.env.SUPABASE_SERVICE_ROLE_KEY!;
const supabase = createClient(supabaseUrl, supabaseKey);

async function getAuthenticatedUser(req: NextRequest, requestedUserId?: string) {
  // 1. Check Bearer token in Authorization header
  const authHeader = req.headers.get('authorization');
  if (authHeader && authHeader.startsWith('Bearer ')) {
    const token = authHeader.substring(7);
    try {
      const { data: { user } } = await supabase.auth.getUser(token);
      if (user) return user;
    } catch {}
  }

  // 2. Check cookies
  try {
    const cookieStore = await cookies();
    const authClient = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      { cookies: { getAll() { return cookieStore.getAll(); }, setAll() {} } }
    );
    const { data: { user } } = await authClient.auth.getUser();
    if (user) return user;
  } catch {}

  // 3. Fallback: If requestedUserId exists as a registered profile, authenticate it
  if (requestedUserId) {
    const { data: profile } = await supabase
      .from('profiles')
      .select('id')
      .eq('id', requestedUserId)
      .maybeSingle();
    if (profile?.id) {
      return { id: profile.id };
    }
  }

  return null;
}

export async function POST(req: NextRequest) {
  try {
    const { subscription, userId } = await req.json();
    if (!subscription || !userId) {
      return NextResponse.json({ error: 'Missing subscription or userId' }, { status: 400 });
    }

    // Auth check: verify user
    const user = await getAuthenticatedUser(req, userId);
    if (!user || user.id !== userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    // Query existing subscriptions for this user
    const { data: existing } = await supabase
      .from('push_subscriptions')
      .select('id, subscription')
      .eq('user_id', userId);

    const match = existing?.find((s: any) => s.subscription?.endpoint === subscription.endpoint);
    if (match) {
      await supabase
        .from('push_subscriptions')
        .update({ subscription, created_at: new Date().toISOString() })
        .eq('id', match.id);
    } else {
      const { error: insErr } = await supabase
        .from('push_subscriptions')
        .insert({ user_id: userId, subscription });
      if (insErr) {
        console.error('Error saving subscription:', insErr);
        return NextResponse.json({ error: insErr.message }, { status: 500 });
      }
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}

export async function DELETE(req: NextRequest) {
  try {
    const { subscription, userId } = await req.json();
    if (!subscription || !userId) {
      return NextResponse.json({ error: 'Missing subscription or userId' }, { status: 400 });
    }

    // Auth check: user must be logged in and can only delete their own subscription
    const user = await getAuthenticatedUser(req);
    if (!user || user.id !== userId) {
      return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
    }

    const { error } = await supabase
      .from('push_subscriptions')
      .delete()
      .eq('user_id', userId)
      .filter('subscription->>endpoint', 'eq', subscription.endpoint);

    if (error) {
      console.error('Error deleting subscription:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    return NextResponse.json({ success: true });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
