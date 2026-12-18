import { createBrowserClient } from '@supabase/ssr';
import { invalidateSwrPrefix } from '@/lib/swrCache';

let supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL || '';
if (!supabaseUrl.startsWith('http://') && !supabaseUrl.startsWith('https://')) {
  supabaseUrl = 'https://placeholder-project-id.supabase.co';
}

const supabaseAnonKey = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY || 'placeholder-anon-key-eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBsYWNlaG9sZGVyIiwicm9sZSI6ImFub24iLCJpYXQiOjE1OTg4NzQxMjEsImV4cCI6MTkwNDQ1MDEyMX0.placeholder-signature';

// Use createBrowserClient (from @supabase/ssr) with 1-year persistent cookie lifetime
// so users NEVER get logged out when app is swiped away from RAM (like Cufy/Tinder).
export const supabase = createBrowserClient(supabaseUrl, supabaseAnonKey, {
  cookieOptions: {
    maxAge: 31536000, // 1 year (365 days) persistent auth cookie
    path: '/',
    sameSite: 'lax',
  },
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  }
});



export type Profile = {
  id: string;
  full_name: string;
  age: number;
  gender: string;
  bio: string;
  city: string;
  height: string;
  occupation: string;
  education: string;
  religion: string;
  drinking: string;
  smoking: string;
  relationship_goal: string;
  interests: string[];
  prompts: { question: string; answer: string }[];
  photos: string[];
  status: 'pending' | 'approved' | 'rejected' | 'expired';
  approved_at: string | null;
  expires_at: string | null;
  payment_screenshot: string | null;
  created_at: string;
  looking_for: string;
  mother_tongue: string;
  zodiac: string;
  diet: string;
  pets: string;
  political_views: string;
};

export type Match = {
  id: string;
  user1_id: string;
  user2_id: string;
  created_at: string;
};

export type Message = {
  id: string;
  match_id: string;
  sender_id: string;
  content: string;
  created_at: string;
  read: boolean;
};

export type Like = {
  id: string;
  from_user_id: string;
  to_user_id: string;
  created_at: string;
};

export function isMaleGender(gender?: string | null): boolean {
  const lower = (gender || '').toLowerCase();
  return lower === 'male' || lower === 'man' || lower === 'boy' || lower === 'm';
}

export function isPlanExpired(
  profile: { status?: string | null; gender?: string | null; expires_at?: string | null } | null | undefined
): boolean {
  if (!profile) return false;
  if (profile.status === 'expired') return true;
  if (profile.status === 'approved' && isMaleGender(profile.gender)) {
    return !profile.expires_at || new Date(profile.expires_at) < new Date();
  }
  return false;
}

export function isProfileComplete(profile: any): boolean {
  if (!profile) return false;
  const hasGender = typeof profile.gender === 'string' && profile.gender.trim().length > 0;
  const hasAge = Number(profile.age) >= 18;
  const hasPhotos = Array.isArray(profile.photos) && profile.photos.length > 0;
  return hasGender && hasAge && hasPhotos;
}

const CACHE_KEYS = [
  'cupid_matches_data',
  'cupid_browse_profiles',
  'cupid_browse_idx',
  'cupid_browse_current_id',
  'cupid_browse_filters',
  'cupid_my_profile_data',
  'cupid_nav_profile',
  'cupid_unread_likes',
  'cupid_unread_msgs',
];

const memoryDataCache = new Map<string, string>();
let cleanedLegacyStorage = false;

function scrubLegacySensitiveStorage(): void {
  if (cleanedLegacyStorage || typeof window === 'undefined') return;
  cleanedLegacyStorage = true;
  try {
    CACHE_KEYS.filter((k) => k !== 'cupid_browse_filters').forEach((k) => {
      window.sessionStorage.removeItem(k);
      window.localStorage.removeItem(`cache_${k}`);
    });
    window.localStorage.removeItem('cache_cupid_browse_filters');
    for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith('cupid_chat_msgs_')) {
        window.sessionStorage.removeItem(k);
      }
    }
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const k = window.localStorage.key(i);
      if (k && (k.startsWith('cache_cupid_') || k.startsWith('cupid_chat_msgs_'))) {
        window.localStorage.removeItem(k);
      }
    }
  } catch {}
}

/** Reads a cached string from strict in-memory store (or non-sensitive filter prefs in sessionStorage). */
export function readPersistedCache(key: string): string | null {
  if (typeof window === 'undefined') return null;
  scrubLegacySensitiveStorage();
  const mem = memoryDataCache.get(key);
  if (mem !== undefined) return mem;
  if (key === 'cupid_browse_filters') {
    try {
      const s = window.sessionStorage.getItem(key);
      if (s !== null) {
        memoryDataCache.set(key, s);
        return s;
      }
    } catch {}
  }
  return null;
}

/** Writes cached private/chat/profile data strictly in-memory; only non-sensitive filter state hits sessionStorage. */
export function writePersistedCache(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  scrubLegacySensitiveStorage();
  memoryDataCache.set(key, value);
  if (key === 'cupid_browse_filters') {
    try {
      window.sessionStorage.setItem(key, value);
    } catch {}
  }
}

/** Removes a single key from in-memory and storage caches. */
export function removePersistedCache(key: string): void {
  memoryDataCache.delete(key);
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.removeItem(key);
    window.localStorage.removeItem(`cache_${key}`);
  } catch {}
}

/** Clears cached profile/browse/matches session data without resetting native login state. */
export function invalidateUserDataCaches(): void {
  invalidateSwrPrefix();
  const savedFilters = memoryDataCache.get('cupid_browse_filters');
  memoryDataCache.clear();
  if (savedFilters !== undefined) {
    memoryDataCache.set('cupid_browse_filters', savedFilters);
  }
  if (typeof window === 'undefined') return;
  try {
    CACHE_KEYS.filter((k) => k !== 'cupid_browse_filters').forEach((k) => {
      window.sessionStorage.removeItem(k);
      window.localStorage.removeItem(`cache_${k}`);
    });
  } catch {}
}

/** Synchronously checks whether a Supabase auth cookie or storage token exists on client. */
export function hasStoredSession(): boolean {
  if (typeof window === 'undefined') return false;
  try {
    if (window.location.search.includes('code=') || window.location.hash.includes('access_token=')) {
      return true;
    }
    if (document.cookie && /(?:^|;\s*)sb-[^=]*-auth-token(?:\.\d+)?=/.test(document.cookie)) {
      return true;
    }
    for (let i = 0; i < window.localStorage.length; i++) {
      const key = window.localStorage.key(i);
      if (key && key.startsWith('sb-') && key.endsWith('-auth-token') && window.localStorage.getItem(key)) {
        return true;
      }
    }
  } catch {}
  return false;
}

/** Clears cached authenticated view state and resets native Android last-visited route. */
export function clearClientSessionCache(): void {
  memoryDataCache.clear();
  if (typeof window === 'undefined') return;
  invalidateSwrPrefix();
  try {
    CACHE_KEYS.forEach((k) => {
      window.sessionStorage.removeItem(k);
      window.localStorage.removeItem(`cache_${k}`);
    });
    for (let i = window.sessionStorage.length - 1; i >= 0; i--) {
      const k = window.sessionStorage.key(i);
      if (k && k.startsWith('cupid_chat_msgs_')) window.sessionStorage.removeItem(k);
    }
    for (let i = window.localStorage.length - 1; i >= 0; i--) {
      const k = window.localStorage.key(i);
      if (k && (k.startsWith('cache_cupid_') || k.startsWith('cupid_chat_msgs_'))) {
        window.localStorage.removeItem(k);
      }
    }
  } catch {}
  try {
    (window as any)?.CupidNativeBridge?.onLogout?.();
  } catch {}
}
