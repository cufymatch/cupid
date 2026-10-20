import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getAllObservations, findAuthenticBankCredit, claimBankCredit } from '@/lib/youpi/observation-store';

const PLAN_DAYS: Record<string, number> = {
  '1day': 1,
  '7days': 7,
  '15days': 15,
  '30days': 30,
};

export async function POST(req: NextRequest) {
  try {
    let body: any;
    try {
      body = await req.json();
    } catch {
      return NextResponse.json({ error: 'Malformed JSON payload' }, { status: 400 });
    }

    const { userId, phone, planId = '30days', amount = 249, orderId, utr } = body || {};

    if (!userId && !phone) {
      return NextResponse.json({ error: 'Missing userId or phone number.' }, { status: 400 });
    }

    const cleanUtr = utr ? String(utr).trim().replace(/\D/g, '') : null;
    const expectedAmount = Number(amount) || 249;

    const supabaseAdmin = createClient(
      process.env.NEXT_PUBLIC_SUPABASE_URL!,
      process.env.SUPABASE_SERVICE_ROLE_KEY!
    );

    // 1. Fetch target user profile
    let profile: any = null;
    if (userId) {
      const { data, error } = await supabaseAdmin.from('profiles').select('*').eq('id', userId).maybeSingle();
      if (!error && data) profile = data;
    }

    if (!profile && phone) {
      const cleanPhone = String(phone).trim().replace(/\D/g, '').slice(-10);
      const { data, error } = await supabaseAdmin.from('profiles').select('*').ilike('phone', `%${cleanPhone}%`).maybeSingle();
      if (!error && data) profile = data;
    }

    if (!profile) {
      return NextResponse.json({ error: 'Profile not found. Please log in first.' }, { status: 404 });
    }

    let matchedObs: any = null;

    // 2. YOUPI-PG ATTRIBUTION: UTR-Specific Matching vs Smart 1-Tap Auto-Match
    if (cleanUtr && cleanUtr.length === 12) {
      // User provided 12-digit UTR -> Exact match mode
      // Prevent duplicate UTR redemption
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
          return NextResponse.json({
            verified: false,
            autoApproved: false,
            requiresUtr: true,
            message: 'This 12-digit UTR has already been redeemed on another account. If you believe this is an error, please upload your screenshot for admin review.'
          }, { status: 409 });
        }
      }

      matchedObs = await findAuthenticBankCredit(cleanUtr, expectedAmount);

      if (!matchedObs) {
        return NextResponse.json({
          verified: false,
          autoApproved: false,
          requiresUtr: true,
          message: `Payment of ₹${expectedAmount} with UTR ${cleanUtr} has not been detected in bank records yet. If you just paid, please wait 30 seconds for your bank SMS to sync, or upload your payment screenshot below.`
        }, { status: 422 });
      }

    } else {
      // User did NOT enter UTR -> Try intelligent zero-typing auto-match
      const observations = await getAllObservations();
      const nowMs = Date.now();

      // Find un-attributed bank credits matching this exact amount received in the last 15 minutes
      const candidates = observations.filter(o => 
        o.attributionStatus === 'UNATTRIBUTED' &&
        Math.abs(o.amount - expectedAmount) < 1 &&
        (nowMs - new Date(o.observedAt).getTime() <= 15 * 60 * 1000)
      );

      if (candidates.length === 0) {
        return NextResponse.json({
          verified: false,
          autoApproved: false,
          requiresUtr: true,
          message: `Payment of ₹${expectedAmount} not detected in bank records yet. If you just paid, please enter your 12-digit UPI Ref ID / UTR or upload your payment screenshot below.`
        }, { status: 422 });
      }

      if (candidates.length > 1) {
        // ⚠️ COLLISION / MULTIPLE PAYMENTS DETECTED:
        // 2 or more users paid around the same time. Require UTR to safely attribute!
        return NextResponse.json({
          verified: false,
          autoApproved: false,
          requiresUtr: true,
          collisionDetected: true,
          message: `Multiple payments of ₹${expectedAmount} detected in bank records. Please enter the 12-digit UPI Ref ID / UTR from your payment receipt to identify your payment.`
        }, { status: 422 });
      }

      // Exactly 1 unambiguous un-attributed payment exists -> Auto-claim with zero input!
      matchedObs = candidates[0];
    }

    // 3. Authentic Bank Observation found -> Claim it exclusively for this profile
    await claimBankCredit(matchedObs.id, profile.id);

    // 4. Calculate expiration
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
      { question: '_metadata_plan_amount', answer: String(expectedAmount) },
      { question: '_metadata_amount_paid', answer: String(expectedAmount) },
      { question: '_metadata_utr', answer: matchedObs.bankReferenceNumber },
      { question: '_metadata_order_id', answer: orderId || `CUP-${Date.now()}` },
      { question: '_metadata_auto_approved', answer: 'true' },
      { question: '_metadata_payment_method', answer: `YOUPI_${matchedObs.source}` },
      { question: '_metadata_verified_at', answer: now.toISOString() },
    ];

    // 5. Update database profile to approved
    const { error: updateErr } = await supabaseAdmin
      .from('profiles')
      .update({
        status: 'approved',
        approved_at: now.toISOString(),
        expires_at: expiresAt.toISOString(),
        payment_screenshot: profile.payment_screenshot || `https://youpi-pg.internal/verified-utr/${matchedObs.bankReferenceNumber}`,
        prompts: updatedPrompts,
      })
      .eq('id', profile.id);

    if (updateErr) {
      throw updateErr;
    }

    return NextResponse.json({
      success: true,
      verified: true,
      autoApproved: true,
      redirectUrl: '/browse',
      message: 'Bank payment verified by YouPI-PG! Profile approved.'
    });

  } catch (error: any) {
    console.error('Verify UPI Error:', error);
    return NextResponse.json({ error: error.message || 'Internal server error' }, { status: 500 });
  }
}
