import { NextRequest, NextResponse } from 'next/server';

export async function POST(req: NextRequest) {
  try {
    const { serviceId, templateId, publicKey, to, subject, htmlBody } = await req.json();

    const effectiveServiceId = serviceId || process.env.EMAILJS_SERVICE_ID || process.env.NEXT_PUBLIC_EMAILJS_SERVICE_ID;
    const effectiveTemplateId = templateId || process.env.EMAILJS_TEMPLATE_ID || process.env.NEXT_PUBLIC_EMAILJS_TEMPLATE_ID;
    const effectivePublicKey = publicKey || process.env.EMAILJS_PUBLIC_KEY || process.env.NEXT_PUBLIC_EMAILJS_PUBLIC_KEY;
    const effectivePrivateKey = process.env.EMAILJS_PRIVATE_KEY;

    if (!effectiveServiceId || !effectiveTemplateId || !effectivePublicKey || !to || !Array.isArray(to) || to.length === 0) {
      return NextResponse.json({ error: 'Missing EmailJS parameters or recipients' }, { status: 400 });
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

    let sentCount = 0;
    let failedCount = 0;
    const errors: string[] = [];

    // Send to each recipient individually via EmailJS API
    for (const item of to) {
      const email = typeof item === 'string' ? item : item.email;
      const name = typeof item === 'string' ? 'there' : item.name;
      
      const personalisedHtml = htmlBody.replace(/\{\{name\}\}/g, name);
      const personalisedSubject = subject.replace(/\{\{name\}\}/g, name);

      try {
        const payload: any = {
          service_id: effectiveServiceId,
          template_id: effectiveTemplateId,
          user_id: effectivePublicKey,
          template_params: {
            to_email: email,
            email_subject: personalisedSubject,
            message: personalisedHtml,
          }
        };

        if (effectivePrivateKey) {
          payload.accessToken = effectivePrivateKey;
        }

        const emailJsRes = await fetch('https://api.emailjs.com/api/v1.0/email/send', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });

        if (emailJsRes.ok) {
          sentCount++;
        } else {
          failedCount++;
          const text = await emailJsRes.text();
          errors.push(`${email}: ${text}`);
        }
      } catch (err: any) {
        failedCount++;
        errors.push(`${email}: ${err.message}`);
      }
    }

    return NextResponse.json({ success: true, sent: sentCount, failed: failedCount, errors });
  } catch (err: any) {
    return NextResponse.json({ error: err.message }, { status: 500 });
  }
}
