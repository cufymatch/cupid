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

    // 1. Find profile by email (first try direct email column, fall back to JSONB search)
    const clientKey = isServiceRoleConfigured 
      ? serviceRoleKey 
      : process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!;
    
    const dbClient = createClient(supabaseUrl, clientKey);

    let matchedProfile = null;
    let { data: colProfile, error: profileErr } = await dbClient
      .from('profiles')
      .select('id, status, prompts')
      .eq('email', email.trim().toLowerCase())
      .maybeSingle();

    if (profileErr) {
      console.error('Error querying profiles by email column:', profileErr);
      return NextResponse.json({ error: profileErr.message }, { status: 500 });
    }

    if (colProfile) {
      matchedProfile = colProfile;
    } else {
      // Fallback: search within prompts JSONB array containment for older profiles
      const { data: jsonProfile, error: jsonErr } = await dbClient
        .from('profiles')
        .select('id, status, prompts')
        .contains('prompts', [{ question: '_metadata_email', answer: email.trim().toLowerCase() }])
        .maybeSingle();

      if (jsonErr) {
        console.error('Error querying profiles by prompts JSONB:', jsonErr);
        return NextResponse.json({ error: jsonErr.message }, { status: 500 });
      }
      matchedProfile = jsonProfile;
    }

    // 2. Check if user exists in auth.users (requires service role key)
    let existsInAuth = false;
    let authUserId = matchedProfile?.id || null;

    if (isServiceRoleConfigured) {
      const adminClient = createClient(supabaseUrl, serviceRoleKey);
      const { data: { users }, error: listError } = await adminClient.auth.admin.listUsers();
      if (!listError && users) {
        const existingUser = users.find(u => u.email?.toLowerCase() === email.toLowerCase());
        if (existingUser) {
          existsInAuth = true;
          authUserId = existingUser.id;
        }
      }
    } else {
      // If service role is not configured, we assume they exist in auth if we found a profile
      existsInAuth = !!matchedProfile;
    }

    if (!existsInAuth && !matchedProfile) {
      // User doesn't exist in auth or profiles, they can sign up normally
      return NextResponse.json({ isArchived: false, exists: false });
    }

    // 3. Determine if they are allowed to recreate the profile
    // They are allowed if:
    // - Profile is archived/deleted
    // - OR they exist in auth but have NO profile in public.profiles
    const hasNoProfile = !matchedProfile;
    const isArchived = matchedProfile?.status === 'archived';

    if (isArchived || hasNoProfile) {
      const targetId = authUserId || matchedProfile?.id;
      
      // SECURITY FIX: Prevent Account Takeover (ATO)
      // Try to log in with the provided credentials first.
      // If it fails with Invalid login credentials, block the reactivation.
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
