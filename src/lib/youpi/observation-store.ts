import fs from 'fs';
import path from 'path';

export interface BankObservation {
  id: string;
  source: 'SMS' | 'GMAIL' | 'ANDROID_OBSERVER' | 'WEBHOOK' | 'MANUAL_IMPORT';
  amount: number;
  amountPaise: number;
  bankReferenceNumber: string; // 12-digit UTR
  senderVpa?: string;
  observedAt: string;
  attributionStatus: 'UNATTRIBUTED' | 'ATTRIBUTED';
  attributedUserId?: string;
  rawSnippet?: string;
  createdAt: string;
}

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'youpi_observations.json');

function ensureDataFile() {
  if (!fs.existsSync(DATA_DIR)) {
    fs.mkdirSync(DATA_DIR, { recursive: true });
  }
  if (!fs.existsSync(DATA_FILE)) {
    fs.writeFileSync(DATA_FILE, JSON.stringify([]), 'utf-8');
  }
}

export function getAllObservations(): BankObservation[] {
  ensureDataFile();
  try {
    const raw = fs.readFileSync(DATA_FILE, 'utf-8');
    return JSON.parse(raw);
  } catch {
    return [];
  }
}

export function saveObservations(obs: BankObservation[]) {
  ensureDataFile();
  fs.writeFileSync(DATA_FILE, JSON.stringify(obs, null, 2), 'utf-8');
}

export function addBankObservation(entry: {
  source: 'SMS' | 'GMAIL' | 'ANDROID_OBSERVER' | 'WEBHOOK' | 'MANUAL_IMPORT';
  amount: number;
  bankReferenceNumber: string;
  senderVpa?: string;
  observedAt?: Date | string;
  rawSnippet?: string;
}): BankObservation | null {
  const cleanUtr = String(entry.bankReferenceNumber || '').trim().replace(/\D/g, '');
  if (cleanUtr.length !== 12) return null;

  const observations = getAllObservations();

  // Check if this UTR was already recorded
  const existing = observations.find(o => o.bankReferenceNumber === cleanUtr);
  if (existing) return existing;

  const now = new Date().toISOString();
  const newObs: BankObservation = {
    id: `obs_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
    source: entry.source,
    amount: entry.amount,
    amountPaise: Math.round(entry.amount * 100),
    bankReferenceNumber: cleanUtr,
    senderVpa: entry.senderVpa,
    observedAt: entry.observedAt ? new Date(entry.observedAt).toISOString() : now,
    attributionStatus: 'UNATTRIBUTED',
    rawSnippet: entry.rawSnippet,
    createdAt: now,
  };

  observations.unshift(newObs);
  saveObservations(observations);
  return newObs;
}

/**
 * Authoritatively verifies if this UTR and exact Amount were actually received by the bank!
 * Strict rule: If no authentic bank observation exists, IT CANNOT BE AUTO-APPROVED!
 */
export function findAuthenticBankCredit(utr: string, expectedAmount: number): BankObservation | null {
  const cleanUtr = String(utr || '').trim().replace(/\D/g, '');
  if (cleanUtr.length !== 12) return null;

  const observations = getAllObservations();
  const match = observations.find(o => 
    o.bankReferenceNumber === cleanUtr &&
    o.attributionStatus === 'UNATTRIBUTED' &&
    Math.abs(o.amount - expectedAmount) < 1 // Match within ₹1 margin
  );

  return match || null;
}

export function claimBankCredit(observationId: string, userId: string): boolean {
  const observations = getAllObservations();
  const idx = observations.findIndex(o => o.id === observationId);
  if (idx === -1) return false;

  observations[idx].attributionStatus = 'ATTRIBUTED';
  observations[idx].attributedUserId = userId;
  saveObservations(observations);
  return true;
}
