import crypto from 'crypto';
import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import bcrypt from 'bcryptjs';

export async function POST(req: NextRequest) {
  try {
    const { username, password } = await req.json();
    if (!username || !password) {
      return NextResponse.json({ error: 'Username and password are required' }, { status: 400 });
    }

    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // Query agent by username and password - only select non-sensitive fields
    const { data: agent, error } = await supabaseAdmin
      .from('agents')
      .select('id, name, username, referral_code, profit_percentage, upi_id, total_withdrawn, college_name, created_at, password')
      .eq('username', username)
      .maybeSingle();

    if (error || !agent) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    const storedPassword = String(agent.password || '');
    const suppliedPassword = String(password || '');

    let passwordOk = false;
    // bcrypt hash
    if (storedPassword.startsWith('$2a$') || storedPassword.startsWith('$2b$') || storedPassword.startsWith('$2y$')) {
      passwordOk = await bcrypt.compare(suppliedPassword, storedPassword);
    } else {
      // legacy: plaintext or sha256: prefixed
      if (storedPassword === suppliedPassword) {
        passwordOk = true;
        // migrate to bcrypt
        const hashed = await bcrypt.hash(suppliedPassword, 10);
        await supabaseAdmin.from('agents').update({ password: hashed }).eq('id', agent.id);
      } else if (storedPassword.startsWith('sha256:')) {
        const legacy = storedPassword.slice(7);
        const suppliedHash = crypto.createHash('sha256').update(suppliedPassword).digest('hex');
        if (suppliedHash === legacy) {
          passwordOk = true;
          const hashed = await bcrypt.hash(suppliedPassword, 10);
          await supabaseAdmin.from('agents').update({ password: hashed }).eq('id', agent.id);
        }
      }
    }

    if (!passwordOk) {
      return NextResponse.json({ error: 'Invalid credentials' }, { status: 401 });
    }

    // Generate session token
    const token = crypto.randomUUID();
    const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000); // 7 days

    const { error: sessionErr } = await supabaseAdmin
      .from('agent_sessions')
      .insert({
        agent_id: agent.id,
        token: token,
        expires_at: expiresAt.toISOString()
      });

    if (sessionErr) throw sessionErr;

    const response = NextResponse.json({
      success: true,
      token,
      agent: {
        id: agent.id,
        username: agent.username,
        referral_code: agent.referral_code,
        profit_percentage: agent.profit_percentage
      }
    });

    response.cookies.set({
      name: 'cupid_agent_token',
      value: token,
      httpOnly: true,
      secure: process.env.NODE_ENV === 'production',
      sameSite: 'lax',
      path: '/',
      maxAge: 60 * 60 * 24 * 7
    });

    return response;
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
