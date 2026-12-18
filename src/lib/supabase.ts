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

/** Reads a cached string from sessionStorage or persisted localStorage (for instant cold app open). */
export function readPersistedCache(key: string): string | null {
  if (typeof window === 'undefined') return null;
  try {
    const s = window.sessionStorage.getItem(key);
    if (s !== null) return s;
    const l = window.localStorage.getItem(`cache_${key}`);
    if (l !== null) {
      window.sessionStorage.setItem(key, l);
      return l;
    }
  } catch {}
  return null;
}

/** Writes a cached string to both sessionStorage and localStorage (survives Android cold restarts). */
export function writePersistedCache(key: string, value: string): void {
  if (typeof window === 'undefined') return;
  try {
    window.sessionStorage.setItem(key, value);
    window.localStorage.setItem(`cache_${key}`, value);
  } catch {}
}

/** Clears cached profile/browse/matches session data without resetting native login state. */
export function invalidateUserDataCaches(): void {
  if (typeof window === 'undefined') return;
  invalidateSwrPrefix();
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
  if (typeof window === 'undefined') return;
  invalidateSwrPrefix();
  try {
    CACHE_KEYS.forEach((k) => {
      window.sessionStorage.removeItem(k);
      window.localStorage.removeItem(`cache_${k}`);
    });
  } catch {}
  try {
    (window as any)?.CupidNativeBridge?.onLogout?.();
  } catch {}
}
