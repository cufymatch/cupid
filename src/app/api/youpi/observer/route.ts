import { NextRequest, NextResponse } from 'next/server';
import { BankSmsParser, BankEmailParser } from '@/lib/youpi/parsers';
import { addBankObservation, getAllObservations } from '@/lib/youpi/observation-store';

export async function POST(req: NextRequest) {
  try {
    let content = '';
    let sender = '';
    let source: any = 'SMS';
    let subject = '';
    let amount: any;
    let utr: any;
    let senderVpa: any;

    const contentType = req.headers.get('content-type') || '';

    if (contentType.includes('application/json')) {
      try {
        const body = await req.json();
        content = body.rawText || body.text || body.message || body.msg || body.sms || body.body || body.content || '';
        sender = body.sender || body.from || body.phone || '';
        source = body.source || 'SMS';
        subject = body.subject || '';
        amount = body.amount;
        utr = body.utr || body.rrn;
        senderVpa = body.senderVpa || body.vpa;
      } catch {
        content = await req.text();
      }
    } else if (contentType.includes('application/x-www-form-urlencoded')) {
      const formData = await req.formData();
      content = (formData.get('text') || formData.get('message') || formData.get('msg') || formData.get('body') || formData.get('sms') || formData.get('rawText') || '') as string;
      sender = (formData.get('sender') || formData.get('from') || '') as string;
    } else {
      content = await req.text();
    }

    let extractedAmount = amount ? Number(amount) : undefined;
    let extractedUtr = utr ? String(utr).trim().replace(/\D/g, '') : undefined;
    let extractedVpa = senderVpa;

    // Parse raw bank message if amount or UTR is missing
    if (content && (!extractedAmount || !extractedUtr || extractedUtr.length !== 12)) {
      const isEmail = source === 'GMAIL' || source === 'EMAIL';
      const parsed = isEmail
        ? BankEmailParser.parse({ subject, body: content, from: sender })
        : BankSmsParser.parse({ text: content, sender });

      if (parsed) {
        if (!extractedAmount && parsed.amount) extractedAmount = parseFloat(parsed.amount);
        if (!extractedUtr && parsed.bankReferenceNumber) extractedUtr = parsed.bankReferenceNumber.replace(/\D/g, '');
        if (!extractedVpa && parsed.senderVpa) extractedVpa = parsed.senderVpa;
      }
    }

    if (!extractedAmount || !extractedUtr || extractedUtr.length !== 12) {
      return NextResponse.json({ 
        error: 'Could not extract valid amount and 12-digit UTR from bank message.',
        parsed: { amount: extractedAmount, utr: extractedUtr },
        receivedSnippet: content.slice(0, 150)
      }, { status: 400 });
    }

    const obs = await addBankObservation({
      source,
      amount: extractedAmount,
      bankReferenceNumber: extractedUtr,
      senderVpa: extractedVpa,
      rawSnippet: content.substring(0, 250),
    });

    return NextResponse.json({
      success: true,
      message: 'Bank payment observation recorded successfully.',
      observation: obs
    });

  } catch (error: any) {
    console.error('[YouPI Observer Error]:', error);
    return NextResponse.json({ error: error.message || 'Observation error' }, { status: 500 });
  }
}

export async function GET() {
  const obs = await getAllObservations();
  return NextResponse.json({ 
    success: true,
    count: obs.length, 
    observations: obs 
  });
}
