import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

const ADMIN_EMAIL = (process.env.NEXT_PUBLIC_ADMIN_EMAIL || 'cupid.livepro@gmail.com').toLowerCase();

export async function middleware(request: NextRequest) {
  const pathname = request.nextUrl.pathname;
  const isAdminRoute = pathname === '/admin' || pathname.startsWith('/admin/');
  const isAdminLoginPage = pathname === '/admin' || pathname === '/admin/';
  const isAdmin2fa = pathname.startsWith('/admin/2fa');
  const isAdminApiRoute = pathname === '/api/admin-agents' || pathname.startsWith('/api/admin-agents') || pathname === '/api/admin-profiles' || pathname.startsWith('/api/admin-profiles') || pathname === '/api/send-bulk-email' || pathname.startsWith('/api/send-bulk-email') || pathname === '/api/send-bulk-emailjs' || pathname.startsWith('/api/send-bulk-emailjs');
  const isAgentLoginRoute = pathname === '/agent/login';
  const isAgentRoute = pathname === '/agent/dashboard' || pathname.startsWith('/agent/') || pathname.startsWith('/api/agent/');

  let response = NextResponse.next({ request: { headers: request.headers } });

  // Allow the admin login page and 2FA pages through without authentication
  if (isAdminLoginPage || isAdmin2fa) {
    return response;
  }

  if (isAdminRoute || isAdminApiRoute) {
    const supabase = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() {
            return request.cookies.getAll();
          },
          setAll(cookiesToSet) {
            cookiesToSet.forEach(({ name, value, options }) => {
              request.cookies.set(name, value);
              response.cookies.set(name, value, options);
            });
          },
        },
      }
    );

    const { data: { user }, error } = await supabase.auth.getUser();
    if (error || !user || user.email?.toLowerCase() !== ADMIN_EMAIL) {
      const loginUrl = new URL('/admin', request.url);
      loginUrl.search = '';
      return NextResponse.redirect(loginUrl);
    }

    // Enforce 2FA if configured for this admin in profiles prompts
    try {
      const { createClient } = await import('@supabase/supabase-js');
      const adminClient = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);
      const { data: profile } = await adminClient.from('profiles').select('prompts').eq('id', user.id).maybeSingle();
      const meta = profile?.prompts?.find((p: any) => p.question === '_metadata_2fa');
      const parsed = meta ? JSON.parse(meta.answer) : null;
      if (parsed && parsed.enabled) {
        const twofa = request.cookies.get('cupid_2fa')?.value;
        if (!twofa) {
          return NextResponse.redirect(new URL('/admin/2fa/verify', request.url));
        }
      }
    } catch (e) {
      // ignore and allow access if lookup fails
      console.warn('2FA enforcement check failed', e);
    }

    return response;
  }

  if (isAgentLoginRoute) {
    return response;
  }

  if (isAgentRoute) {
    const token = request.headers.get('Authorization')?.replace('Bearer ', '').trim() || request.cookies.get('cupid_agent_token')?.value || '';
    if (!token) {
      if (pathname.startsWith('/api/agent/')) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      return NextResponse.redirect(new URL('/agent/login', request.url));
    }

    const { createClient } = await import('@supabase/supabase-js');
    const adminClient = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    const { data: session, error } = await adminClient
      .from('agent_sessions')
      .select('agent_id')
      .eq('token', token)
      .gt('expires_at', new Date().toISOString())
      .maybeSingle();

    if (error || !session) {
      if (pathname.startsWith('/api/agent/')) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      return NextResponse.redirect(new URL('/agent/login', request.url));
    }
  }

  return response;
}

export const config = {
  matcher: ['/admin/:path*', '/agent/:path*', '/api/agent/:path*', '/api/admin-agents', '/api/admin-agents/:path*', '/api/admin-profiles', '/api/admin-profiles/:path*', '/api/send-bulk-email', '/api/send-bulk-emailjs'],
};
