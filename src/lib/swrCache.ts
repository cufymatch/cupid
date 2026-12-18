'use client';

/**
 * Lightweight in-memory Stale-While-Revalidate (SWR) store with in-flight request deduplication.
 * Prevents tab-switch refetch storms and eliminates duplicate user profile fetches across components.
 */

interface CacheEntry<T = any> {
  data: T;
  timestamp: number;
}

const DEFAULT_STALE_MS = 60_000; // 60 seconds
const memoryStore = new Map<string, CacheEntry>();
const inFlight = new Map<string, Promise<any>>();
let coldBootCompleted = false;

export function hasColdBooted(): boolean {
  return coldBootCompleted;
}

export function markColdBooted(): void {
  coldBootCompleted = true;
}

export function resetColdBoot(): void {
  coldBootCompleted = false;
}

export function getSwrEntry<T = any>(
  key: string,
  staleTimeMs = DEFAULT_STALE_MS
): { data: T | null; isFresh: boolean; ageMs: number } {
  const entry = memoryStore.get(key);
  if (!entry) return { data: null, isFresh: false, ageMs: Infinity };
  const ageMs = Date.now() - entry.timestamp;
  return {
    data: entry.data as T,
    isFresh: ageMs < staleTimeMs,
    ageMs,
  };
}

export function setSwrEntry<T = any>(key: string, data: T): void {
  memoryStore.set(key, { data, timestamp: Date.now() });
}

export function invalidateSwrPrefix(prefix?: string): void {
  if (!prefix) {
    memoryStore.clear();
    inFlight.clear();
    return;
  }
  for (const key of Array.from(memoryStore.keys())) {
    if (key.startsWith(prefix)) memoryStore.delete(key);
  }
  for (const key of Array.from(inFlight.keys())) {
    if (key.startsWith(prefix)) inFlight.delete(key);
  }
}

export async function fetchWithSwr<T>(
  key: string,
  fetcher: () => Promise<T>,
  options?: { staleTimeMs?: number; force?: boolean }
): Promise<T> {
  const staleTimeMs = options?.staleTimeMs ?? DEFAULT_STALE_MS;
  const force = Boolean(options?.force);

  if (!force) {
    const existing = getSwrEntry<T>(key, staleTimeMs);
    if (existing.isFresh && existing.data !== null) {
      return existing.data;
    }
  }

  const active = inFlight.get(key);
  if (active) {
    return active as Promise<T>;
  }

  const promise = fetcher()
    .then((result) => {
      if (result !== null && result !== undefined) {
        setSwrEntry(key, result);
      }
      return result;
    })
    .finally(() => {
      inFlight.delete(key);
    });

  inFlight.set(key, promise);
  return promise;
}
