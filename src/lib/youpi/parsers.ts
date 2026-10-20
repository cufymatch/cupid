/**
 * YouPI-PG Bank Parsers ported directly from gxurav1710/YouPI-PG
 * Extracts amounts, 12-digit UTR/RRN, and sender VPAs from Indian Bank SMS & Emails
 * Supported: SBI, HDFC, ICICI, Axis, Kotak, PNB, Bank of Baroda, Paytm Payments Bank, PhonePe, GPay, etc.
 */

export function extractIntelligentAmount(text: string): { amountStr: string; amountPaise: number } | null {
  if (!text || typeof text !== 'string') return null;

  // Pattern 1: Standard currency prefix (e.g. Rs 499, Rs. 499, ₹499, INR 499, Rs. 49.00)
  const prefixMatch = text.match(/(?:rs\.?|inr|₹)[\s:=-]*([\d,]+(?:\.\d{1,2})?)/i);
  if (prefixMatch && prefixMatch[1]) {
    const clean = prefixMatch[1].replace(/,/g, '');
    const num = parseFloat(clean);
    if (!isNaN(num) && num > 0) {
      return { amountStr: clean, amountPaise: Math.round(num * 100) };
    }
  }

  // Pattern 2: Standard currency suffix (e.g. 499 Rs, 49.00 INR, 249.00 Rs, 99rs, 149 inr)
  const suffixMatch = text.match(/(?:^|[^\w.])([\d,]+(?:\.\d{1,2})?)[\s:=-]*(?:rs\.?|inr|₹)/i);
  if (suffixMatch && suffixMatch[1]) {
    const clean = suffixMatch[1].replace(/,/g, '');
    const num = parseFloat(clean);
    if (!isNaN(num) && num > 0) {
      return { amountStr: clean, amountPaise: Math.round(num * 100) };
    }
  }

  // Pattern 3: Number adjacent to credit keywords
  const creditProximityMatch = text.match(/(?:credited|received|deposit|payment|paid|transferred|upi|cr)[\s\w:]*?([\d,]+(?:\.\d{1,2})?)|([\d,]+(?:\.\d{1,2})?)[\s\w:]*?(?:credited|received|deposit|payment|paid|transferred|upi|cr)/i);
  if (creditProximityMatch) {
    const rawVal = creditProximityMatch[1] || creditProximityMatch[2];
    if (rawVal) {
      const clean = rawVal.replace(/,/g, '');
      const num = parseFloat(clean);
      if (/^\d+(\.\d{1,2})?$/.test(clean) && num < 10000000 && num > 0) {
        return { amountStr: clean, amountPaise: Math.round(num * 100) };
      }
    }
  }

  // Pattern 4: Standalone decimal currency number (e.g. 49.00, 99.00, 149.00, 249.00)
  const standaloneDecimal = text.match(/\b(\d{1,6}\.\d{2})\b/);
  if (standaloneDecimal && standaloneDecimal[1]) {
    const clean = standaloneDecimal[1];
    const num = parseFloat(clean);
    if (!isNaN(num) && num > 0) {
      return { amountStr: clean, amountPaise: Math.round(num * 100) };
    }
  }

  return null;
}

export class BankSmsParser {
  static parse(sms: { text: string; sender?: string; timestamp?: Date | number | string }) {
    const text = (sms.text || '').trim();
    if (!text) return null;

    // Check if SMS represents an incoming credit
    const creditKeywords = /(credited|received|deposit|payment received|payment|upi\/cr|transferred)/i;
    if (!creditKeywords.test(text)) {
      return null;
    }

    // Ignore pure debits
    if (/(debited|withdrawn|sent rs|paid rs)/i.test(text) && !/(credited|received|deposit)/i.test(text)) {
      return null;
    }

    // 1. Extract Amount
    const extractedAmount = extractIntelligentAmount(text);
    if (!extractedAmount) return null;

    // 2. Extract Bank Reference / UTR / RRN (12 digits)
    let bankRef: string | undefined;
    const utrPatterns = [
      /(?:upi\s*ref(?:erence)?\s*(?:no\.?|num)?|utr(?:\s*no\.?)?|rrn(?:\s*no\.?)?|txn\s*(?:id|ref)?|ref\s*no\.?)[\s:=-]+([a-zA-Z0-9]{6,25})/i,
      /(?:ref(?:\s*no)?\s*[:#\s]?\s*)([a-zA-Z0-9]{8,22})/i,
      /(?:[^\d]|^)([0-9]{12})(?:[^\d]|$)/,
      /\b([0-9]{12})\b/
    ];

    for (const pat of utrPatterns) {
      const match = text.match(pat);
      if (match && match[1]) {
        const cleanDigits = match[1].trim().replace(/\D/g, '');
        if (cleanDigits.length === 12) {
          bankRef = cleanDigits;
          break;
        } else if (cleanDigits.length >= 6) {
          bankRef = match[1].trim();
        }
      }
    }

    // 3. Extract Sender VPA
    let senderVpa: string | undefined;
    const vpaMatch = text.match(/(?:from|by|vpa)\s+([a-zA-Z0-9.\-_]{2,64}@[a-zA-Z0-9.\-_]{2,32})/i);
    if (vpaMatch && vpaMatch[1]) {
      senderVpa = vpaMatch[1].trim().replace(/[.,;]+$/, '');
    }

    let observedAt = new Date();
    if (sms.timestamp) {
      const parsed = new Date(sms.timestamp);
      if (!isNaN(parsed.getTime())) observedAt = parsed;
    }

    return {
      amountPaise: extractedAmount.amountPaise,
      amount: extractedAmount.amountStr,
      bankReferenceNumber: bankRef,
      senderVpa,
      observedAt,
      rawText: text
    };
  }
}

export class BankEmailParser {
  static parse(email: { subject?: string; body?: string; from?: string; date?: Date | string }) {
    if (!email) return null;
    const combinedText = `${email.subject || ''} ${email.body || ''}`.trim();
    if (!combinedText) return null;

    const creditKeywords = /(credited|credit|received|deposit|payment received|payment|upi\/cr|transferred)/i;
    if (!creditKeywords.test(combinedText)) return null;

    if (/(debited|withdrawn|sent rs|paid rs)/i.test(combinedText) && !/(credited|credit|received|deposit)/i.test(combinedText)) {
      return null;
    }

    const extractedAmount = extractIntelligentAmount(combinedText);
    if (!extractedAmount) return null;

    let bankRef: string | undefined;
    const refMatch = combinedText.match(/(?:utr|ref(?:\s*no)?|txn(?:\s*id)?|rrn)[:\s#]+([a-zA-Z0-9\-_]{6,35})/i);
    if (refMatch && refMatch[1]) {
      bankRef = refMatch[1].trim();
    } else {
      const upiCrMatch = combinedText.match(/UPI\/CR\/([a-zA-Z0-9\-_]+)/i);
      if (upiCrMatch && upiCrMatch[1]) {
        bankRef = upiCrMatch[1].trim();
      } else {
        const d12Match = combinedText.match(/\b([0-9]{12})\b/);
        if (d12Match && d12Match[1]) {
          bankRef = d12Match[1].trim();
        }
      }
    }

    let senderVpa: string | undefined;
    const vpaMatch = combinedText.match(/(?:from|by|vpa)\s+([a-zA-Z0-9.\-_]{2,100}@[a-zA-Z0-9.\-_]{2,64})/i);
    if (vpaMatch && vpaMatch[1]) {
      senderVpa = vpaMatch[1].trim().replace(/[.,;]+$/, '');
    }

    let observedAt = new Date();
    if (email.date) {
      const parsedDate = new Date(email.date);
      if (!isNaN(parsedDate.getTime())) observedAt = parsedDate;
    }

    return {
      amountPaise: extractedAmount.amountPaise,
      amount: extractedAmount.amountStr,
      bankReferenceNumber: bankRef,
      senderVpa,
      observedAt,
      rawSnippet: combinedText.substring(0, 300)
    };
  }
}
