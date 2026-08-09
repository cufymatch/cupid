import { createServerClient } from '@supabase/ssr';
import { NextResponse, type NextRequest } from 'next/server';

// Use private ADMIN_EMAIL (not NEXT_PUBLIC_) — server-only, never sent to browser
const ADMIN_EMAIL = (
  process.env.ADMIN_EMAIL ||
  process.env.NEXT_PUBLIC_ADMIN_EMAIL ||
  'cupid.livepro@gmail.com'
).toLowerCase();

// Paths that should NEVER be blocked or redirected
const ALWAYS_ALLOW = ['/admin', '/admin/'];
const ALWAYS_ALLOW_PREFIX = ['/admin/2fa'];

export async function middleware(request: NextRequest) {
  const { pathname } = request.nextUrl;

  // ── 1. Admin login page + 2FA pages: always allow through (no auth check)
  if (ALWAYS_ALLOW.includes(pathname) || ALWAYS_ALLOW_PREFIX.some(p => pathname.startsWith(p))) {
    return NextResponse.next({ request: { headers: request.headers } });
  }

  let response = NextResponse.next({ request: { headers: request.headers } });

  // ── 2. Protected admin routes (dashboard + API)
  const isProtectedAdminPage = pathname.startsWith('/admin/') && !pathname.startsWith('/admin/2fa');
  const isAdminApiRoute =
    pathname.startsWith('/api/admin-agents') ||
    pathname.startsWith('/api/admin-profiles') ||
    pathname.startsWith('/api/send-bulk-email') ||
    pathname.startsWith('/api/send-bulk-emailjs');

  if (isProtectedAdminPage || isAdminApiRoute) {
    try {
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
        if (isAdminApiRoute) {
          return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
        }
        // Redirect to login page (absolute to avoid loops)
        return NextResponse.redirect(new URL('/admin', request.url));
      }

      // Enforce 2FA if enabled for this admin
      try {
        const { createClient } = await import('@supabase/supabase-js');
        const adminClient = createClient(
          process.env.NEXT_PUBLIC_SUPABASE_URL!,
          process.env.SUPABASE_SERVICE_ROLE_KEY!
        );
        const { data: profile } = await adminClient
          .from('profiles')
          .select('prompts')
          .eq('id', user.id)
          .maybeSingle();

        const meta = profile?.prompts?.find((p: any) => p.question === '_metadata_2fa');
        const parsed = meta ? JSON.parse(meta.answer) : null;

        if (parsed?.enabled) {
          const twofa = request.cookies.get('cupid_2fa')?.value;
          if (!twofa) {
            return NextResponse.redirect(new URL('/admin/2fa/verify', request.url));
          }
        }
      } catch (e) {
        // If 2FA check fails, allow access rather than breaking admin access
        console.warn('2FA check error (non-fatal):', e);
      }

      return response;
    } catch (err) {
      console.error('Admin middleware error:', err);
      if (isAdminApiRoute) {
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
      }
      return NextResponse.redirect(new URL('/admin', request.url));
    }
  }

  // ── 3. Agent login page: always allow through
  if (pathname === '/agent/login') {
    return response;
  }

  // ── 4. Protected agent routes
  const isAgentRoute =
    pathname.startsWith('/agent/') ||
    pathname.startsWith('/api/agent/');

  if (isAgentRoute) {
    const token =
      request.headers.get('Authorization')?.replace('Bearer ', '').trim() ||
      request.cookies.get('cupid_agent_token')?.value ||
      '';

    if (!token) {
      if (pathname.startsWith('/api/agent/')) {
        return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });
      }
      return NextResponse.redirect(new URL('/agent/login', request.url));
    }

    try {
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
    } catch (err) {
      console.error('Agent middleware error:', err);
      if (pathname.startsWith('/api/agent/')) {
        return NextResponse.json({ error: 'Internal error' }, { status: 500 });
      }
      return NextResponse.redirect(new URL('/agent/login', request.url));
    }
  }

  return response;
}

export const config = {
  matcher: [
    // Protect admin pages (but NOT /admin itself — the login page)
    '/admin/dashboard',
    '/admin/dashboard/:path*',
    // Protect admin APIs
    '/api/admin-agents',
    '/api/admin-agents/:path*',
    '/api/admin-profiles',
    '/api/admin-profiles/:path*',
    '/api/send-bulk-email',
    '/api/send-bulk-emailjs',
    // Protect agent routes
    '/agent/dashboard',
    '/agent/:path*',
    '/api/agent/:path*',
  ],
};
