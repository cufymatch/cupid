import { NextRequest, NextResponse } from 'next/server';
import { BankSmsParser, BankEmailParser } from '@/lib/youpi/parsers';
import { addBankObservation, getAllObservations } from '@/lib/youpi/observation-store';

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { source = 'SMS', rawText, text, subject, amount, utr, senderVpa, sender } = body;

    const content = rawText || text || '';

    let extractedAmount = amount ? Number(amount) : undefined;
    let extractedUtr = utr ? String(utr).trim().replace(/\D/g, '') : undefined;
    let extractedVpa = senderVpa;

    // Parse raw bank message if amount or UTR is missing
    if (content && (!extractedAmount || !extractedUtr)) {
      const isEmail = source === 'GMAIL' || source === 'EMAIL';
      const parsed = isEmail
        ? BankEmailParser.parse({ subject, body: content, from: sender })
        : BankSmsParser.parse({ text: content, sender });

      if (parsed) {
        if (!extractedAmount && parsed.amount) extractedAmount = parseFloat(parsed.amount);
        if (!extractedUtr && parsed.bankReferenceNumber) extractedUtr = parsed.bankReferenceNumber;
        if (!extractedVpa && parsed.senderVpa) extractedVpa = parsed.senderVpa;
      }
    }

    if (!extractedAmount || !extractedUtr || extractedUtr.length !== 12) {
      return NextResponse.json({ 
        error: 'Could not extract valid amount and 12-digit UTR from bank message.',
        parsed: { amount: extractedAmount, utr: extractedUtr }
      }, { status: 400 });
    }

    const obs = addBankObservation({
      source,
      amount: extractedAmount,
      bankReferenceNumber: extractedUtr,
      senderVpa: extractedVpa,
      rawSnippet: content.substring(0, 250),
    });

    return NextResponse.json({
      success: true,
      message: 'Bank payment observation recorded.',
      observation: obs
    });

  } catch (error: any) {
    return NextResponse.json({ error: error.message || 'Observation error' }, { status: 500 });
  }
}

export async function GET() {
  const obs = getAllObservations();
  return NextResponse.json({ count: obs.length, observations: obs });
}
