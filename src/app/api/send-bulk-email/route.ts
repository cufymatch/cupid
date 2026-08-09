import { NextRequest, NextResponse } from 'next/server';
import nodemailer from 'nodemailer';

export async function POST(req: NextRequest) {
  try {
    const { to, subject, html } = await req.json();

    if (!to || !Array.isArray(to) || to.length === 0) {
      return NextResponse.json({ error: 'No recipients provided' }, { status: 400 });
    }

    // 1. Authenticate admin (via Auth header or cookies)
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
        },
      }
    );
    
    const authHeader = req.headers.get('Authorization') || '';
    const token = authHeader.replace('Bearer ', '').trim();
    
    let user = null;
    if (token) {
      const { data: tokenData } = await authClient.auth.getUser(token);
      user = tokenData?.user || null;
    }
    if (!user) {
      const { data: cookieData } = await authClient.auth.getUser();
      user = cookieData?.user || null;
    }
    
    const adminEmail = process.env.ADMIN_EMAIL || process.env.NEXT_PUBLIC_ADMIN_EMAIL || 'cupid.livepro@gmail.com';
    if (!user || user.email?.toLowerCase() !== adminEmail.toLowerCase()) {
      return NextResponse.json({ error: 'Unauthorized: Admin access required' }, { status: 401 });
    }

    if (!process.env.GMAIL_USER || !process.env.GMAIL_APP_PASSWORD) {
      return NextResponse.json({ error: 'GMAIL_USER and GMAIL_APP_PASSWORD not set in environment variables' }, { status: 400 });
    }

    const transporter = nodemailer.createTransport({
      service: 'gmail',
      auth: {
        user: process.env.GMAIL_USER,
        pass: process.env.GMAIL_APP_PASSWORD,
      },
    });

    // Send in batches of 50 to avoid rate limits
    const batchSize = 50;
    let sent = 0;
    let failed = 0;
    const errors: string[] = [];

    for (let i = 0; i < to.length; i += batchSize) {
      const batch = to.slice(i, i + batchSize);
      try {
        await transporter.sendMail({
          from: `"Cupid" <${process.env.GMAIL_USER}>`,
          bcc: batch.join(','), // BCC for privacy
          subject,
          html,
        });
        sent += batch.length;
      } catch (err: any) {
        failed += batch.length;
        errors.push(err.message || String(err));
        console.error('SMTP sending error:', err);
      }
    }

    return NextResponse.json({ success: true, sent, failed, errors });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
