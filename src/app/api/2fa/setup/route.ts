import { NextRequest, NextResponse } from 'next/server';

import speakeasy from 'speakeasy';
import qrcode from 'qrcode';

export async function POST(req: NextRequest) {
  try {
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

    // Generate TOTP secret
    const secret = speakeasy.generateSecret({ length: 20, name: `Cupid (${user.email})` });
    const otpauth = secret.otpauth_url || '';
    const qr = await qrcode.toDataURL(otpauth);

    // Create backup codes (plain to show to user)
    const backupCodes: string[] = [];
    for (let i = 0; i < 8; i++) {
      const code = Math.random().toString(36).slice(2, 10).toUpperCase();
      backupCodes.push(code);
    }

    // Store secret and backup codes into profiles prompts using service role client
    const { createClient } = await import('@supabase/supabase-js');
    const adminClient = createClient(process.env.NEXT_PUBLIC_SUPABASE_URL!, process.env.SUPABASE_SERVICE_ROLE_KEY!);

    // Save as a metadata prompt entry
    const { data: profile } = await adminClient
      .from('profiles')
      .select('prompts')
      .eq('id', user.id)
      .maybeSingle();

    const prompts = (profile?.prompts || []).filter((p: any) => p.question !== '_metadata_2fa');
    prompts.push({ question: '_metadata_2fa', answer: JSON.stringify({ secret: secret.base32, enabled: true, backup_codes: backupCodes }) });

    await adminClient.from('profiles').update({ prompts }).eq('id', user.id);

    return NextResponse.json({ success: true, qr, backupCodes });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
