import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';

export async function POST(req: NextRequest) {
  try {
    const { email, password } = await req.json();
    if (!email || !password) {
      return NextResponse.json({ error: 'Missing email or password' }, { status: 400 });
    }

    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL!;
    const serviceRoleKey = process.env.SUPABASE_SERVICE_ROLE_KEY;
    const isServiceRoleConfigured = serviceRoleKey && serviceRoleKey !== 'your_service_role_key_here';

    const clientKey = isServiceRoleConfigured
      ? serviceRoleKey
      : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;

    const dbClient = createClient(supabaseUrl, clientKey);

    let existsInAuth = false;
    let authUserId = null;
    let matchedProfile = null;

    if (isServiceRoleConfigured) {
      const adminClient = createClient(supabaseUrl, serviceRoleKey);
      
      // 1. Find the user in auth.users by email
      // Note: auth.admin.getUserByEmail doesn't exist in supabase-js v2.
      // Use listUsers with a filter instead.
      const { data: listData, error: findError } = await adminClient.auth.admin.listUsers({ perPage: 1000 });
      const normalizedEmail = email.trim().toLowerCase();
      const foundUser = !findError ? (listData?.users || []).find((u: any) => u.email?.toLowerCase() === normalizedEmail) : null;
      if (foundUser) {
        existsInAuth = true;
        authUserId = foundUser.id;
      }
      
      // 2. If user exists in Auth, fetch their profile by ID (safest method)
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
    } else {
      // Fallback if no service role (cannot list users securely)
      // This is a rare edge case, we assume they don't exist to allow standard signup flow failure 
      // which Supabase Auth will natively reject with "User already registered" if true.
      existsInAuth = false;
    }

    if (!existsInAuth && !matchedProfile) {
      // User doesn't exist in auth or profiles — they can sign up normally
      return NextResponse.json({ isArchived: false, exists: false });
    }

    // 3. Determine if they are allowed to recreate the profile
    const hasNoProfile = !matchedProfile;
    const isArchived = matchedProfile?.status === 'archived';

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
          { password: password }
        );
        if (updateError) {
          console.error('Failed to update user password:', updateError);
        }
      } else {
        console.warn('SUPABASE_SERVICE_ROLE_KEY is not configured. Password update skipped.');
      }
      return NextResponse.json({ isArchived: true, exists: true });
    }

    // Existing active/pending user
    return NextResponse.json({ isArchived: false, exists: true });
  } catch (err: any) {
    console.error('Archived signup check error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
