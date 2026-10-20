import { NextRequest, NextResponse } from 'next/server';
import { createClient } from '@supabase/supabase-js';
import { getAllObservations, claimBankCredit } from '@/lib/youpi/observation-store';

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

    // 2. YOUPI-PG ATTRIBUTION CHECK:
    // Check if an authentic bank observation for this exact amount exists in the observation store
    const observations = await getAllObservations();
    const cleanUtr = utr ? String(utr).trim().replace(/\D/g, '') : null;

    // Match by exact UTR if provided, or by exact amount credited in the last 15 minutes
    const nowMs = Date.now();
    const matchedObs = observations.find(o => {
      if (o.attributionStatus !== 'UNATTRIBUTED') return false;
      if (Math.abs(o.amount - expectedAmount) > 1) return false;

      if (cleanUtr && cleanUtr.length === 12) {
        return o.bankReferenceNumber === cleanUtr;
      }

      // Check if received recently (within last 15 minutes)
      const obsTime = new Date(o.observedAt).getTime();
      return (nowMs - obsTime) <= 15 * 60 * 1000;
    });

    if (!matchedObs) {
      // ⚠️ DO NOT AUTO-APPROVE! Bank credit not detected yet.
      return NextResponse.json({
        verified: false,
        autoApproved: false,
        message: `Payment of ₹${expectedAmount} not detected in bank records yet. Please upload your payment screenshot below so admin can verify and approve your profile from the backend.`
      }, { status: 422 });
    }

    // 3. Authentic Bank Observation found -> Claim it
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
