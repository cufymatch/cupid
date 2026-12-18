import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { 
  getAllObservations, 
  findAuthenticBankCredit, 
  claimBankCredit,
  recordVerificationAttempt,
  clearVerificationAttempt
} from '@/lib/youpi/observation-store';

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
      if (cleanPhone.length >= 10) {
        const { data, error } = await supabaseAdmin.from('profiles').select('*').ilike('phone', `%${cleanPhone}%`).maybeSingle();
        if (!error && data) {
          profile = data;
        } else {
          // Fallback: phone is stored inside prompts metadata (_metadata_phone) when profiles.phone column is absent
          const { data: candidates } = await supabaseAdmin.from('profiles').select('*');
          if (candidates) {
            profile = candidates.find((p: any) => {
              const pPhone = p.prompts?.find((pr: any) => pr.question === '_metadata_phone')?.answer || '';
              return pPhone.replace(/\D/g, '').endsWith(cleanPhone);
            }) || null;
          }
        }
      }
    }

    if (!profile) {
      return NextResponse.json({ error: 'Profile not found. Please log in first.' }, { status: 404 });
    }

    let matchedObs: any = null;

    // 2. YOUPI-PG SMART ATTRIBUTION LOGIC:
    if (cleanUtr && cleanUtr.length === 12) {
      // User provided UTR -> Check exact UTR and exact amount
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
            fallbackToScreenshot: true,
            message: 'This 12-digit UTR has already been redeemed on another account. Please upload your payment screenshot below so admin can manually verify.'
          }, { status: 409 });
        }
      }

      matchedObs = await findAuthenticBankCredit(cleanUtr, expectedAmount);

      if (!matchedObs) {
        // "utr n chle to ss maagna" -> Fallback to Screenshot
        return NextResponse.json({
          verified: false,
          autoApproved: false,
          fallbackToScreenshot: true,
          message: `Payment of exact ₹${expectedAmount} with UTR ${cleanUtr} could not be confirmed in bank records. Please upload your payment screenshot below so admin can approve your account.`
        }, { status: 422 });
      }

    } else {
      // User did NOT provide UTR (zero-typing mode)
      // 1. Record check attempt and get count of distinct users verifying this exact amount
      const activeUserCount = await recordVerificationAttempt(profile.id, expectedAmount);

      // 2. Fetch un-attributed bank credits matching this EXACT amount
      const observations = await getAllObservations();
      const nowMs = Date.now();
      const candidates = observations.filter(o => 
        o.attributionStatus === 'UNATTRIBUTED' &&
        Math.abs(o.amount - expectedAmount) < 0.5 && // Exact amount matching!
        (nowMs - new Date(o.observedAt).getTime() <= 30 * 60 * 1000)
      );

      const bankCreditCount = candidates.length;

      // RULE A: 0 payments in bank for this exact amount
      if (bankCreditCount === 0) {
        return NextResponse.json({
          verified: false,
          autoApproved: false,
          requiresUtr: true,
          message: `Payment of exact ₹${expectedAmount} not detected in bank records yet. If you just paid, please enter your 12-digit UPI Ref ID / UTR or upload payment screenshot below.`
        }, { status: 422 });
      }

      // RULE B: 2 users on same plan, but ONLY 1 payment received in bank!
      // ("agar 2 users aae same plan pr and 1 payment hi aai h to utr lena")
      if (activeUserCount >= 2 && bankCreditCount < activeUserCount) {
        return NextResponse.json({
          verified: false,
          autoApproved: false,
          requiresUtr: true,
          collisionDetected: true,
          message: `Multiple users are active on the ₹${expectedAmount} plan, but only 1 payment was received. Please enter the 12-digit UPI Ref ID / UTR from your receipt to identify your payment.`
        }, { status: 422 });
      }

      // RULE C: If bankCreditCount >= activeUserCount
      // - 1 user and 1 payment -> Auto-approve with 0 UTR!
      // - 2 users on different plans (different amounts) -> Auto-approve with 0 UTR!
      // - 2 users on same plan, and 2 payments received in bank -> Auto-approve both with 0 UTR!
      matchedObs = candidates[0];
    }

    // 3. Claim the matched authentic bank credit exclusively for this profile
    await claimBankCredit(matchedObs.id, profile.id);
    await clearVerificationAttempt(profile.id);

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
