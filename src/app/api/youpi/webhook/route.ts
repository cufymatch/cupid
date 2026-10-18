import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import crypto from 'crypto';

const PLAN_DAYS: Record<string, number> = {
  '1day': 1,
  '7days': 7,
  '15days': 15,
  '30days': 30,
};

export async function POST(req: NextRequest) {
  try {
    const rawBody = await req.text();
    const signature = req.headers.get('x-gateway-signature') || '';
    const secret = process.env.YOUPI_WEBHOOK_SECRET;

    // Verify HMAC-SHA256 signature if secret is configured
    if (secret) {
      const expectedHmac = 'sha256=' + crypto.createHmac('sha256', secret).update(rawBody).digest('hex');
      if (
        signature.length !== expectedHmac.length ||
        !crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expectedHmac))
      ) {
        return NextResponse.json({ error: 'Invalid HMAC signature' }, { status: 401 });
      }
    }

    let payload: any;
    try {
      payload = JSON.parse(rawBody);
    } catch {
      return NextResponse.json({ error: 'Malformed JSON payload' }, { status: 400 });
    }

    const { event, orderId, amount, utr, paymentId, customerPhone, userId, planId = '30days' } = payload;

    if (event !== 'SUCCESS' && event !== 'PAYMENT_RECEIVED') {
      return NextResponse.json({ message: 'Event ignored', event }, { status: 200 });
    }

    const cleanUtr = String(utr || '').trim().replace(/\D/g, '');
    if (cleanUtr.length !== 12) {
      return NextResponse.json({ error: 'Invalid or missing 12-digit UTR in webhook' }, { status: 400 });
    }

    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // Find profile by orderId (saved in metadata), userId, or customerPhone
    let profile: any = null;

    if (userId) {
      const { data } = await supabaseAdmin.from('profiles').select('*').eq('id', userId).maybeSingle();
      profile = data;
    }

    if (!profile && customerPhone) {
      const cleanPhone = String(customerPhone).trim().replace(/\D/g, '').slice(-10);
      const { data } = await supabaseAdmin.from('profiles').select('*').ilike('phone', `%${cleanPhone}%`).maybeSingle();
      profile = data;
    }

    if (!profile && orderId) {
      // Look up profile where prompts has this orderId
      const { data: allProfiles } = await supabaseAdmin.from('profiles').select('*');
      if (allProfiles) {
        profile = allProfiles.find((p: any) => 
          p.prompts?.some((pr: any) => pr.question === '_metadata_order_id' && pr.answer === orderId)
        );
      }
    }

    if (!profile) {
      console.warn(`[YouPI Webhook] No matching Cupid profile found for orderId: ${orderId}, phone: ${customerPhone}, userId: ${userId}`);
      return NextResponse.json({ error: 'No matching user profile found for auto-approval.' }, { status: 404 });
    }

    // Check duplicate UTR on other accounts
    const { data: duplicateCheck } = await supabaseAdmin
      .from('profiles')
      .select('id, prompts')
      .neq('id', profile.id);

    if (duplicateCheck && duplicateCheck.length > 0) {
      const isDuplicate = duplicateCheck.some((p: any) => {
        const existingUtr = p.prompts?.find((pr: any) => pr.question === '_metadata_utr')?.answer;
        return existingUtr === cleanUtr;
      });
      if (isDuplicate) {
        return NextResponse.json({ error: 'UTR already redeemed on another account' }, { status: 409 });
      }
    }

    const now = new Date();
    const days = PLAN_DAYS[planId] || 30;
    const expiresAt = new Date(now.getTime() + days * 24 * 60 * 60 * 1000);

    const existingPrompts = (profile.prompts || []).filter(
      (pr: any) => 
        pr.question !== '_metadata_selected_plan' && 
        pr.question !== '_metadata_plan_amount' &&
        pr.question !== '_metadata_amount_paid' &&
        pr.question !== '_metadata_utr' &&
        pr.question !== '_metadata_order_id' &&
        pr.question !== '_metadata_auto_approved' &&
        pr.question !== '_metadata_payment_method' &&
        pr.question !== '_metadata_verified_at'
    );

    const updatedPrompts = [
      ...existingPrompts,
      { question: '_metadata_selected_plan', answer: planId },
      { question: '_metadata_plan_amount', answer: String(amount || '249') },
      { question: '_metadata_amount_paid', answer: String(amount || '249') },
      { question: '_metadata_utr', answer: cleanUtr },
      { question: '_metadata_order_id', answer: orderId || paymentId || `CUP-YOUPI-${Date.now()}` },
      { question: '_metadata_auto_approved', answer: 'true' },
      { question: '_metadata_payment_method', answer: 'YOUPI_PG_WEBHOOK' },
      { question: '_metadata_verified_at', answer: now.toISOString() },
    ];

    // AUTO-APPROVE PROFILE IN SUPABASE
    const { error: updateErr } = await supabaseAdmin
      .from('profiles')
      .update({
        status: 'approved',
        approved_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
        payment_screenshot: profile.payment_screenshot || `https://youpi-pg.internal/utr/${cleanUtr}`,
        prompts: updatedPrompts,
      })
      .eq('id', profile.id);

    if (updateErr) {
      console.error('[YouPI Webhook] Database update error:', updateErr);
      return NextResponse.json({ error: 'Database update failed' }, { status: 500 });
    }

    console.log(`[YouPI Webhook] Auto-approved profile ${profile.id} (${profile.full_name}) for UTR ${cleanUtr}`);

    return NextResponse.json({ 
      success: true, 
      profileId: profile.id, 
      status: 'approved', 
      utr: cleanUtr,
      autoApproved: true 
    });

  } catch (error: any) {
    console.error('[YouPI Webhook] Exception:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
