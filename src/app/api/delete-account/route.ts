import { NextRequest, NextResponse } from 'next/server';
import { createServerClient } from '@supabase/ssr';
import { cookies } from 'next/headers';

export async function POST(req: NextRequest) {
  try {
    const { userId, reason } = await req.json();
    if (!userId) {
      return NextResponse.json({ error: 'No userId provided' }, { status: 400 });
    }

    const isServiceRoleConfigured = 
      process.env.SUPABASE_SERVICE_ROLE_KEY && 
      process.env.SUPABASE_SERVICE_ROLE_KEY !== 'your_service_role_key_here';

    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace('Bearer ', '').trim();

    let dbClient;
    
    // 1. Authenticate the user securely using cookies/token
    const cookieStore = await cookies();
    const authClient = createServerClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
      {
        cookies: {
          getAll() { return cookieStore.getAll(); },
          setAll() {}
        },
      }
    );
    
    const { data: { user }, error: authError } = await authClient.auth.getUser();
    
    // Fallback to token if cookies fail
    let finalUser = user;
    if (!finalUser && token) {
      const { data: tokenData } = await authClient.auth.getUser(token);
      finalUser = tokenData?.user || null;
    }

    if (!finalUser || finalUser.id !== userId) {
      return NextResponse.json({ error: 'Unauthorized: Invalid session or user ID mismatch' }, { status: 401 });
    }

    if (isServiceRoleConfigured) {
      // Use service role key to bypass RLS policies
      const { createClient } = await import('@supabase/supabase-js');
      dbClient = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.SUPABASE_SERVICE_ROLE_KEY!
      );
    } else if (token) {
      // Create client authenticated with the user's JWT
      const { createClient } = await import('@supabase/supabase-js');
      dbClient = createClient(
        process.env.NEXT_PUBLIC_SUPABASE_URL!,
        process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
        {
          global: {
            headers: {
              Authorization: `Bearer ${token}`
            }
          }
        }
      );
    } else {
      // Fallback to cookie-authenticated server client to respect RLS
      const cookieStore = await cookies();
      dbClient = createServerClient(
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
                // Ignore cookie sets in API routes
              }
            },
          },
        }
      );
    }

    // Fetch user's current prompts to append deletion reason metadata
    const { data: currentProfile } = await dbClient
      .from('profiles')
      .select('prompts')
      .eq('id', userId)
      .maybeSingle();

    const existingPrompts = currentProfile?.prompts || [];
    const cleanPrompts = (existingPrompts as any[]).filter(
      (p: any) => p.question !== '_metadata_deletion_reason'
    );
    if (reason) {
      cleanPrompts.push({ question: '_metadata_deletion_reason', answer: reason });
    }

    // Update profile status and fetch result to confirm rows were affected
    const { data, error } = await dbClient
      .from('profiles')
      .update({ status: 'archived', prompts: cleanPrompts })
      .eq('id', userId)
      .select('status');

    if (error) {
      console.error('Delete account database update error:', error);
      return NextResponse.json({ error: error.message }, { status: 500 });
    }

    if (!data || data.length === 0) {
      console.error(`Delete account error: RLS or missing profile blocked update for ID ${userId}`);
      return NextResponse.json({ 
        error: 'Failed to delete account. Database write was blocked (could be an RLS policy issue or constraint violation).' 
      }, { status: 403 });
    }

    // Clean up likes involving the soft-deleted user, but KEEP matches history so admin can see who they matched with
    await dbClient.from('likes')
      .delete()
      .or(`from_user_id.eq.${userId},to_user_id.eq.${userId}`);

    return NextResponse.json({ success: true });
  } catch (err: any) {
    console.error('Delete account route handler error:', err);
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
