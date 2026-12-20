import { createServerClient } from '@supabase/ssr';
import { NextRequest, NextResponse } from 'next/server';
import { isProfileComplete } from '@/lib/supabase';

export async function GET(req: NextRequest) {
  const requestUrl = new URL(req.url);
  const code = requestUrl.searchParams.get('code');
  const next = requestUrl.searchParams.get('next') || '/browse';
  const from = requestUrl.searchParams.get('from');

  const origin = requestUrl.origin;

  if (!code) {
    return NextResponse.redirect(new URL('/login?error=missing_code', origin));
  }

  const pendingCookies: Array<{ name: string; value: string; options: any }> = [];

  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return req.cookies.getAll();
        },
        setAll(cookiesToSet) {
          cookiesToSet.forEach(({ name, value, options }) => {
            pendingCookies.push({
              name,
              value,
              options: {
                ...options,
                maxAge: 31536000,
                path: '/',
                sameSite: 'lax',
              },
            });
          });
        },
      },
    }
  );

  const { data, error } = await supabase.auth.exchangeCodeForSession(code);

  if (error || !data?.user) {
    return NextResponse.redirect(new URL('/login?error=oauth_exchange', origin));
  }

  const user = data.user;
  const adminEmail = (
    process.env.ADMIN_EMAIL ||
    process.env.NEXT_PUBLIC_ADMIN_EMAIL ||
    'cupid.livepro@gmail.com'
  ).toLowerCase();

  let targetPath = next.startsWith('/') ? next : '/browse';

  if (user.email?.toLowerCase() === adminEmail) {
    targetPath = '/admin/dashboard';
  } else {
    const { data: profile } = await supabase
      .from('profiles')
      .select('status, gender, age, photos, payment_screenshot, expires_at')
      .eq('id', user.id)
      .maybeSingle();

    if (!profile || !isProfileComplete(profile)) {
      targetPath = '/signup';
    } else if (profile.status === 'archived') {
      await supabase.auth.signOut();
      const deletedRes = NextResponse.redirect(new URL('/login?error=deleted', origin));
      pendingCookies.forEach(({ name, value, options }) => deletedRes.cookies.set(name, value, options));
      return deletedRes;
    } else if (from === 'signup') {
      // Security: Google initiated from /signup must NEVER sign a user into an existing account
      await supabase.auth.signOut();
      const existsRes = NextResponse.redirect(new URL('/signup?account_exists=1', origin));
      pendingCookies.forEach(({ name, value, options }) => existsRes.cookies.set(name, value, options));
      return existsRes;
    } else {
      const g = (profile.gender || '').toLowerCase();
      const isMaleUser = g === 'male' || g === 'man' || g === 'boy' || g === 'm';
      const isExpired =
        profile.status === 'expired' ||
        (isMaleUser && profile.status === 'approved' && (!profile.expires_at || new Date(profile.expires_at) < new Date()));

      if (isExpired) {
        targetPath = '/payment';
      } else if (profile.status === 'pending') {
        targetPath = isMaleUser && !profile.payment_screenshot ? '/payment' : '/pending';
      } else if (profile.status === 'rejected') {
        targetPath = '/pending';
      } else if (profile.status === 'approved') {
        targetPath = next.startsWith('/') ? next : '/browse';
      } else {
        targetPath = '/signup';
      }
    }
  }

  const response = NextResponse.redirect(new URL(targetPath, origin));
  pendingCookies.forEach(({ name, value, options }) => {
    response.cookies.set(name, value, options);
  });

  return response;
}
