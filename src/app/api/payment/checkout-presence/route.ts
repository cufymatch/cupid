import { NextRequest, NextResponse } from 'next/server';
import { recordVerificationAttempt } from '@/lib/youpi/observation-store';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { userId, amount } = body || {};

    if (!userId || !amount) {
      return NextResponse.json({ ok: false, error: 'Missing userId or amount' }, { status: 400 });
    }

    const expectedAmount = Number(amount) || 249;
    const activeCount = await recordVerificationAttempt(String(userId), expectedAmount);

    return NextResponse.json({ ok: true, activeUsersOnAmount: activeCount });
  } catch (err: any) {
    return NextResponse.json({ ok: false, error: err.message }, { status: 500 });
  }
}
