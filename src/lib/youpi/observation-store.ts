import fs from 'fs';
import path from 'path';
import { createClient } from '@supabase/supabase-js';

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

const STORAGE_BUCKET = 'payment-screenshots';
const OBSERVATIONS_FOLDER = '_observations';

const DATA_DIR = path.join(process.cwd(), 'data');
const DATA_FILE = path.join(DATA_DIR, 'youpi_observations.json');

// In-memory cache for fast lookups
let memoryCache: BankObservation[] = [];
let lastCacheSync = 0;
const CACHE_TTL_MS = 2000;

function getSupabaseAdmin() {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.SUPABASE_SERVICE_ROLE_KEY;
  if (!url || !key) return null;
  return createClient(url, key);
}

function ensureLocalDataFile() {
  try {
    if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });
    if (!fs.existsSync(DATA_FILE)) fs.writeFileSync(DATA_FILE, JSON.stringify([]), 'utf-8');
  } catch {}
}

function readLocalDataFile(): BankObservation[] {
  try {
    ensureLocalDataFile();
    if (fs.existsSync(DATA_FILE)) {
      return JSON.parse(fs.readFileSync(DATA_FILE, 'utf-8'));
    }
  } catch {}
  return [];
}

function writeLocalDataFile(obs: BankObservation[]) {
  try {
    ensureLocalDataFile();
    fs.writeFileSync(DATA_FILE, JSON.stringify(obs, null, 2), 'utf-8');
  } catch {}
}

/**
 * Gets a single observation by its 12-digit UTR
 */
export async function getObservationByUtr(utr: string): Promise<BankObservation | null> {
  const cleanUtr = String(utr || '').trim().replace(/\D/g, '');
  if (cleanUtr.length !== 12) return null;

  // Check memory cache first
  const cached = memoryCache.find(o => o.bankReferenceNumber === cleanUtr);
  if (cached) return cached;

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    const local = readLocalDataFile();
    return local.find(o => o.bankReferenceNumber === cleanUtr) || null;
  }

  try {
    const filePath = `${OBSERVATIONS_FOLDER}/${cleanUtr}.json`;
    const { data, error } = await supabase.storage.from(STORAGE_BUCKET).download(filePath);
    if (!error && data) {
      const parsed: BankObservation = JSON.parse(await data.text());
      return parsed;
    }
  } catch (err) {
    console.warn('[ObservationStore] Error getting observation by UTR:', err);
  }

  return null;
}

/**
 * Retrieves all bank observations from persistent cloud storage
 */
export async function getAllObservations(): Promise<BankObservation[]> {
  const now = Date.now();
  if (memoryCache.length > 0 && (now - lastCacheSync < CACHE_TTL_MS)) {
    return memoryCache;
  }

  const supabase = getSupabaseAdmin();
  if (!supabase) {
    memoryCache = readLocalDataFile();
    return memoryCache;
  }

  try {
    const { data: fileList, error } = await supabase.storage
      .from(STORAGE_BUCKET)
      .list(OBSERVATIONS_FOLDER, { limit: 60, sortBy: { column: 'created_at', order: 'desc' } });

    if (!error && fileList && fileList.length > 0) {
      const jsonFiles = fileList.filter(f => f.name.endsWith('.json'));

      const downloads = await Promise.all(
        jsonFiles.map(async (file) => {
          try {
            const { data } = await supabase.storage.from(STORAGE_BUCKET).download(`${OBSERVATIONS_FOLDER}/${file.name}`);
            if (data) return JSON.parse(await data.text()) as BankObservation;
          } catch {
            return null;
          }
          return null;
        })
      );

      const validObs = downloads.filter((item): item is BankObservation => !!item);
      // Sort newest first
      validObs.sort((a, b) => new Date(b.observedAt || b.createdAt).getTime() - new Date(a.observedAt || a.createdAt).getTime());

      memoryCache = validObs;
      lastCacheSync = now;
      writeLocalDataFile(validObs);
      return validObs;
    }
  } catch (err) {
    console.warn('[ObservationStore] Storage fetch warning:', err);
  }

  if (memoryCache.length === 0) {
    memoryCache = readLocalDataFile();
  }
  return memoryCache;
}

/**
 * Records a new bank payment observation into atomic persistent storage
 */
export async function addBankObservation(entry: {
  source: 'SMS' | 'GMAIL' | 'ANDROID_OBSERVER' | 'WEBHOOK' | 'MANUAL_IMPORT';
  amount: number;
  bankReferenceNumber: string;
  senderVpa?: string;
  observedAt?: Date | string;
  rawSnippet?: string;
}): Promise<BankObservation | null> {
  const cleanUtr = String(entry.bankReferenceNumber || '').trim().replace(/\D/g, '');
  if (cleanUtr.length !== 12) return null;

  const existing = await getObservationByUtr(cleanUtr);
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

  // Update memory cache
  memoryCache = [newObs, ...memoryCache.filter(o => o.bankReferenceNumber !== cleanUtr)];
  lastCacheSync = Date.now();
  writeLocalDataFile(memoryCache);

  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      const filePath = `${OBSERVATIONS_FOLDER}/${cleanUtr}.json`;
      await supabase.storage.from(STORAGE_BUCKET).upload(filePath, Buffer.from(JSON.stringify(newObs, null, 2)), {
        contentType: 'application/json',
        upsert: true,
      });
    } catch (err) {
      console.error('[ObservationStore] Failed to save observation to storage:', err);
    }
  }

  return newObs;
}

/**
 * Authoritatively checks if this UTR and exact Amount were received in bank records
 */
export async function findAuthenticBankCredit(utr: string, expectedAmount: number): Promise<BankObservation | null> {
  const cleanUtr = String(utr || '').trim().replace(/\D/g, '');
  if (cleanUtr.length !== 12) return null;

  const obs = await getObservationByUtr(cleanUtr);
  if (obs && obs.attributionStatus === 'UNATTRIBUTED' && Math.abs(obs.amount - expectedAmount) < 0.5) {
    return obs;
  }

  return null;
}

/**
 * Claims a bank credit for a Cupid user
 */
export async function claimBankCredit(observationIdOrUtr: string, userId: string): Promise<boolean> {
  let cleanUtr = String(observationIdOrUtr || '').trim().replace(/\D/g, '');
  let targetObs: BankObservation | null = null;

  if (cleanUtr.length === 12) {
    targetObs = await getObservationByUtr(cleanUtr);
  }

  if (!targetObs) {
    const all = await getAllObservations();
    targetObs = all.find(o => o.id === observationIdOrUtr || o.bankReferenceNumber === cleanUtr) || null;
    if (targetObs) cleanUtr = targetObs.bankReferenceNumber;
  }

  if (!targetObs || cleanUtr.length !== 12) return false;

  targetObs.attributionStatus = 'ATTRIBUTED';
  targetObs.attributedUserId = userId;

  // Update memory
  const idx = memoryCache.findIndex(o => o.bankReferenceNumber === cleanUtr);
  if (idx !== -1) {
    memoryCache[idx] = targetObs;
  } else {
    memoryCache.unshift(targetObs);
  }
  writeLocalDataFile(memoryCache);

  const supabase = getSupabaseAdmin();
  if (supabase) {
    try {
      const filePath = `${OBSERVATIONS_FOLDER}/${cleanUtr}.json`;
      await supabase.storage.from(STORAGE_BUCKET).upload(filePath, Buffer.from(JSON.stringify(targetObs, null, 2)), {
        contentType: 'application/json',
        upsert: true,
      });
      return true;
    } catch (err) {
      console.error('[ObservationStore] Claim upload error:', err);
      return false;
    }
  }

  return true;
}

export interface VerificationAttempt {
  userId: string;
  amount: number;
  checkedAt: string;
}

const CHECKOUTS_FILE = '_system/active_checkouts.json';

/**
 * Tracks active verification attempts in the last 5 minutes to detect collisions when multiple users pay the same amount.
 * Returns the count of distinct users who have checked for this exact amount.
 */
export async function recordVerificationAttempt(userId: string, amount: number): Promise<number> {
  const supabase = getSupabaseAdmin();
  const now = Date.now();
  const cutoff = now - 5 * 60 * 1000; // 5-minute active window for concurrent users

  let attempts: VerificationAttempt[] = [];

  if (supabase) {
    try {
      const { data } = await supabase.storage.from(STORAGE_BUCKET).download(CHECKOUTS_FILE);
      if (data) {
        const text = await data.text();
        const parsed = JSON.parse(text);
        if (Array.isArray(parsed)) attempts = parsed;
      }
    } catch {}
  }

  // Filter last 15 mins
  attempts = attempts.filter(a => new Date(a.checkedAt).getTime() > cutoff);

  // Add or update this user's check timestamp
  const existingIdx = attempts.findIndex(a => a.userId === userId && Math.abs(a.amount - amount) < 0.5);
  if (existingIdx !== -1) {
    attempts[existingIdx].checkedAt = new Date().toISOString();
  } else {
    attempts.push({ userId, amount, checkedAt: new Date().toISOString() });
  }

  if (supabase) {
    try {
      await supabase.storage.from(STORAGE_BUCKET).upload(CHECKOUTS_FILE, Buffer.from(JSON.stringify(attempts)), {
        contentType: 'application/json',
        upsert: true,
      });
    } catch (err) {
      console.warn('[ObservationStore] Error saving active checkout:', err);
    }
  }

  // Count distinct users who checked this exact amount
  const distinctUsers = new Set(
    attempts.filter(a => Math.abs(a.amount - amount) < 0.5).map(a => a.userId)
  );

  return distinctUsers.size;
}

/**
 * Clears user from active checkout attempts after successful verification
 */
export async function clearVerificationAttempt(userId: string): Promise<void> {
  const supabase = getSupabaseAdmin();
  if (!supabase) return;
  try {
    const { data } = await supabase.storage.from(STORAGE_BUCKET).download(CHECKOUTS_FILE);
    if (data) {
      const parsed: VerificationAttempt[] = JSON.parse(await data.text());
      const updated = parsed.filter(a => a.userId !== userId);
      await supabase.storage.from(STORAGE_BUCKET).upload(CHECKOUTS_FILE, Buffer.from(JSON.stringify(updated)), {
        contentType: 'application/json',
        upsert: true,
      });
    }
  } catch {}
}
