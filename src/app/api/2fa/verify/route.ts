import { NextRequest, NextResponse } from 'next/server';
import speakeasy from 'speakeasy';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const token = body.token?.trim();
    if (!token) return NextResponse.json({ error: 'Missing token' }, { status: 400 });

    const { createServerClient } = await import('@supabase/ssr');
    const { cookies } = await import('next/headers');
    const cookieStore = await cookies();

    const authClient = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return cookieStore.getAll(); },
          setAll() {}
        }
      }
    );

    const { data: { user } } = await authClient.auth.getUser();
    if (!user) return NextResponse.json({ error: 'Unauthorized' }, { status: 401 });

    const { createClient } = await import('@supabase/supabase-js');
    const adminClient = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

    const { data: profile } = await adminClient.from('profiles').select('prompts').eq('id', user.id).maybeSingle();
    const meta = profile?.prompts?.find((p: any) => p.question === '_metadata_2fa');
    if (!meta) return NextResponse.json({ error: '2FA not configured' }, { status: 400 });

    let parsed = null;
    try { parsed = JSON.parse(meta.answer); } catch { parsed = null; }
    if (!parsed || !parsed.secret) return NextResponse.json({ error: '2FA not configured' }, { status: 400 });

    const verified = speakeasy.totp.verify({ secret: parsed.secret, encoding: 'base32', token, window: 1 });

    if (!verified) {
      // allow backup codes
      const codeIndex = parsed.backup_codes?.indexOf(token);
      if (codeIndex === -1) return NextResponse.json({ error: 'Invalid 2FA code' }, { status: 401 });

      // remove used backup code
      parsed.backup_codes.splice(codeIndex, 1);
      if (profile) await adminClient.from('profiles').update({ prompts: profile.prompts.map((p: any) => p.question === '_metadata_2fa' ? { question: '_metadata_2fa', answer: JSON.stringify(parsed) } : p) }).eq('id', user.id);
    }

    // On success, set short-lived httpOnly cookie marking 2FA verified
    const res = NextResponse.json({ success: true });
    res.cookies.set({ name: 'cupid_2fa', value: 'true', httpOnly: true, sameSite: 'lax', secure: process.env.NODE_ENV === 'production', path: '/', maxAge: 60 * 30 });
    return res;
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
