import { cookies } from 'next/headers';
import { redirect } from 'next/navigation';
import { createServerClient } from '@supabase/ssr';

export default async function RootPage() {
  const cookieStore = await cookies();
  const supabase = createServerClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      cookies: {
        getAll() {
          return cookieStore.getAll();
        },
        setAll(cookiesToSet) {
          try {
            cookiesToSet.forEach(({ name, value, options }) =>
              cookieStore.set(name, value, options)
            );
          } catch {
            // ignore
          }
        },
      },
    }
  );

  const { data: { user } } = await supabase.auth.getUser();

  if (!user) {
    redirect('/login');
  }

  const { data: profile } = await supabase
    .from('profiles')
    .select('status, expires_at')
    .eq('id', user.id)
    .single();

  if (!profile) {
    redirect('/signup');
  }

  if (profile.status === 'rejected' || profile.status === 'pending') {
    redirect('/pending');
  }

  if (
    profile.status === 'expired' || 
    (profile.status === 'approved' && profile.expires_at && new Date(profile.expires_at) < new Date())
  ) {
    redirect('/payment');
  }

  redirect('/matches');
}
