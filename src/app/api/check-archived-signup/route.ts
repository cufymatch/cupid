import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

function normalizePhoneDigits(raw?: string): string {
  const digits = (raw || '').replace(/\D/g, '');
  return digits.length >= 10 ? digits.slice(-10) : digits;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const email = typeof body.email === 'string' ? body.email.trim() : '';
    const phone = typeof body.phone === 'string' ? body.phone.trim() : '';
    const password = typeof body.password === 'string' ? body.password : '';
    const checkOnly = Boolean(body.checkOnly) || !password;
    const excludeUserId = typeof body.excludeUserId === 'string' ? body.excludeUserId : '';

    if (!email && !phone) {
      return NextResponse.json({ error: 'Missing email or phone' }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const isServiceRoleConfigured = serviceRoleKey && serviceRoleKey !== 'your_service_role_key_here';

    const clientKey = isServiceRoleConfigured
      ? serviceRoleKey
      : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const dbClient = createClient(supabaseUrl, clientKey);

    let existsInAuth = false;
    let authUserId: string | null = null;
    let matchedProfile: { id: string; status: string } | null = null;
    let matchedBy: 'email' | 'phone' | null = null;

    const normalizedEmail = email.toLowerCase();
    const normalizedPhone = normalizePhoneDigits(phone);

    // 1. Check profiles table for duplicate email or phone (catches >1000 users & phone duplicates)
    if (normalizedEmail) {
      const { data: emailProfiles } = await dbClient
        .from('profiles')
        .select('id, status')
        .ilike('email', normalizedEmail)
        .limit(5);
      const hit = (emailProfiles || []).find((p: any) => p.id !== excludeUserId);
      if (hit) {
        matchedProfile = hit;
        matchedBy = 'email';
      }
    }

    if (!matchedProfile && normalizedPhone.length === 10) {
      const { data: phoneProfiles } = await dbClient
        .from('profiles')
        .select('id, status, phone')
        .ilike('phone', `%${normalizedPhone}`)
        .limit(10);
      const hit = (phoneProfiles || []).find(
        (p: any) => p.id !== excludeUserId && normalizePhoneDigits(p.phone) === normalizedPhone
      );
      if (hit) {
        matchedProfile = { id: hit.id, status: hit.status };
        matchedBy = 'phone';
      }
    }

    // 2. Check auth.users by email via admin API (paginating beyond page 1 if needed)
    if (isServiceRoleConfigured && normalizedEmail && !matchedProfile) {
      const adminClient = createClient(supabaseUrl, serviceRoleKey);
      let page = 1;
      while (page <= 10 && !existsInAuth) {
        const { data: listData, error: findError } = await adminClient.auth.admin.listUsers({ page, perPage: 1000 });
        if (findError) break;
        const users = listData?.users || [];
        const foundUser = users.find((u: any) => u.id !== excludeUserId && u.email?.toLowerCase() === normalizedEmail);
        if (foundUser) {
          existsInAuth = true;
          authUserId = foundUser.id;
          matchedBy = 'email';
          break;
        }
        if (users.length < 1000) break;
        page++;
      }

      if (authUserId) {
        const { data: profile } = await dbClient
          .from('profiles')
          .select('id, status')
          .eq('id', authUserId)
          .maybeSingle();

        if (profile) {
          matchedProfile = profile;
        }
      }
    }

    if (!existsInAuth && !matchedProfile) {
      return NextResponse.json({ isArchived: false, exists: false, matchedBy: null });
    }

    const hasNoProfile = !matchedProfile;
    const isArchived = matchedProfile?.status === 'archived';

    // Read-only blur/pre-submit uniqueness check: never mutate auth state here
    if (checkOnly) {
      if (isArchived) {
        return NextResponse.json({ isArchived: true, exists: true, matchedBy });
      }
      return NextResponse.json({ isArchived: false, exists: true, matchedBy });
    }

    if (isArchived || hasNoProfile) {
      const targetId = authUserId || matchedProfile?.id;

      // SECURITY: Prevent Account Takeover — verify credentials before reactivating
      const { error: signInError } = await dbClient.auth.signInWithPassword({ email, password });
      if (signInError && signInError.message.includes('Invalid login credentials')) {
        return NextResponse.json({
          error: 'This email belongs to a deleted account. Please enter the correct previous password to reactivate it, or contact support.'
        }, { status: 401 });
      }

      if (isServiceRoleConfigured && targetId) {
        const adminClient = createClient(supabaseUrl, serviceRoleKey);
        const { error: updateError } = await adminClient.auth.admin.updateUserById(
          targetId,
          { password }
        );
        if (updateError) {
          console.error('Failed to update user password:', updateError);
        }
      } else {
        console.warn('SUPABASE_SERVICE_ROLE_KEY is not configured. Password update skipped.');
      }
      return NextResponse.json({ isArchived: true, exists: true, matchedBy });
    }

    // Existing active/pending/rejected user — signup must block, never log in
    return NextResponse.json({ isArchived: false, exists: true, matchedBy });
  } catch (err: any) {
    console.error('Archived signup check error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
