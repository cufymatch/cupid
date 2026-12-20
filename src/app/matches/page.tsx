'use client';
import { useEffect, useLayoutEffect, useState, useRef, useCallback, memo } from 'react';
import dynamic from 'next/dynamic';
import { useRouter } from 'next/navigation';
import { supabase, hasStoredSession, clearClientSessionCache, invalidateUserDataCaches, isPlanExpired, readPersistedCache, writePersistedCache } from '@/lib/supabase';
import { fetchWithSwr, invalidateSwrPrefix, hasColdBooted, markColdBooted } from '@/lib/swrCache';
import CupidSplash from '@/components/CupidSplash';
import { MatchesSkeleton } from '@/components/AppSkeletons';
import { Heart, MessageCircle, UserCheck, X, MapPin, Briefcase, ShieldCheck, Sparkles, Flame, Zap, ChevronRight } from 'lucide-react';
import toast from 'react-hot-toast';
import QuestionPhotoBackground from '@/components/QuestionPhotoBackground';
import SmoothImage, { preloadDecodedImage } from '@/components/SmoothImage';
import { AppShell, ScreenScroll } from '@/components/AppShell';

const MatchModal = dynamic(() => import('@/components/MatchModal'), { ssr: false });
const ChatView = dynamic(() => import('@/components/ChatView'), { ssr: false });
const ProfilePreviewModal = dynamic(() => import('@/components/ProfilePreviewModal'), { ssr: false });

const formatLatestMessageText = (content: string) => {
  if (!content) return '';
  if (content.startsWith('{"replyTo":')) {
    try {
      const parsed = JSON.parse(content);
      const text = parsed.text || '';
      if (text.startsWith('sticker:')) {
        return 'Sticker';
      }
      return text;
    } catch (e) {}
  }
  if (content.startsWith('sticker:')) {
    return 'Sticker';
  }
  return content;
};

const formatMatchTime = (dateString: string) => {
  try {
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

    if (diffDays === 0) {
      return date.toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
    }
    if (diffDays === 1) {
      return 'Yesterday';
    }
    if (diffDays < 7) {
      return date.toLocaleDateString([], { weekday: 'short' });
    }
    return date.toLocaleDateString([], { month: 'short', day: 'numeric' });
  } catch {
    return '';
  }
};

type ChatRowItemProps = {
  match: any;
  matchIdx: number;
  myId: string;
  isOnline: boolean;
  shouldStagger: boolean;
  onOpenChat: (match: any) => void;
  onPreview: (other: any) => void;
};

const getDismissedLikesKey = (uid: string) => `cupid_dismissed_likes_${uid}`;

const readDismissedLikeIds = (uid: string): Set<string> => {
  if (typeof window === 'undefined' || !uid) return new Set();
  try {
    const raw = window.localStorage.getItem(getDismissedLikesKey(uid));
    if (!raw) return new Set();
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? new Set(arr.filter((x) => typeof x === 'string')) : new Set();
  } catch {
    return new Set();
  }
};

const saveDismissedLikeId = (uid: string, profileId: string): void => {
  if (typeof window === 'undefined' || !uid || !profileId) return;
  try {
    const set = readDismissedLikeIds(uid);
    set.add(profileId);
    window.localStorage.setItem(getDismissedLikesKey(uid), JSON.stringify(Array.from(set)));
  } catch {}
};

const removeDismissedLikeId = (uid: string, profileId: string): void => {
  if (typeof window === 'undefined' || !uid || !profileId) return;
  try {
    const set = readDismissedLikeIds(uid);
    if (!set.delete(profileId)) return;
    window.localStorage.setItem(getDismissedLikesKey(uid), JSON.stringify(Array.from(set)));
  } catch {}
};

const ChatRowItem = memo(function ChatRowItem({
  match,
  matchIdx,
  myId,
  isOnline,
  shouldStagger,
  onOpenChat,
  onPreview,
}: ChatRowItemProps) {
  const isVerified = match.other?.prompts?.find((p: any) => p.question === '_metadata_verified')?.answer === 'true';
  const latestText = match.latestMessage ? formatLatestMessageText(match.latestMessage.content) : null;
  const timeStr = formatMatchTime(match.latestMessage?.created_at || match.created_at);
  const hasUnread = match.unreadCount > 0;

  return (
    <div
      onClick={() => onOpenChat(match)}
      className={`cupid-press cupid-card-hover${shouldStagger ? ' cupid-stagger-item' : ''}`}
      style={{
        ...(shouldStagger ? ({ '--stagger-idx': matchIdx } as React.CSSProperties) : {}),
        display: 'flex',
        alignItems: 'center',
        gap: 14,
        padding: '12px 14px',
        borderRadius: 20,
        background: hasUnread ? '#FFFFFF' : 'rgba(255, 255, 255, 0.94)',
        border: hasUnread ? '1.5px solid rgba(255, 106, 57, 0.25)' : '1px solid rgba(28, 25, 23, 0.06)',
        boxShadow: hasUnread ? '0 4px 16px rgba(255, 106, 57, 0.08)' : '0 2px 8px rgba(0, 0, 0, 0.025)',
        cursor: 'pointer',
        transition: 'transform var(--motion-fast) var(--ease-out)',
        contentVisibility: 'auto',
        containIntrinsicSize: '0 84px',
      }}
    >
      <div
        style={{ position: 'relative', flexShrink: 0 }}
        onClick={(e) => {
          e.stopPropagation();
          onPreview(match.other);
        }}
        title="Tap to preview profile"
      >
        <div
          className="cupid-press"
          style={{
            width: 58,
            height: 58,
            borderRadius: '50%',
            overflow: 'hidden',
            border: hasUnread ? '2px solid #FF6A39' : '2px solid #FFFFFF',
            boxShadow: '0 2px 10px rgba(0,0,0,0.08)',
            background: '#E5E7EB',
            cursor: 'pointer',
            transition: 'transform var(--motion-fast) var(--ease-out)',
          }}
        >
          <SmoothImage
            src={match.other?.photos?.[0] || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&q=80'}
            alt={match.other?.full_name || 'Match'}
            loading={matchIdx < 6 ? 'eager' : 'lazy'}
            style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
          />
        </div>

        {isOnline && (
          <div style={{
            position: 'absolute',
            bottom: 1,
            right: 1,
            width: 14,
            height: 14,
            borderRadius: '50%',
            background: '#10B981',
            border: '2.5px solid #FFFFFF',
            boxShadow: '0 0 6px rgba(16, 185, 129, 0.4)',
          }} />
        )}
      </div>

      <div style={{ flex: 1, minWidth: 0, display: 'flex', flexDirection: 'column', gap: 3 }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
            <h4 style={{
              fontFamily: 'Plus Jakarta Sans, sans-serif',
              fontSize: 16,
              fontWeight: hasUnread ? 800 : 750,
              color: '#111827',
              margin: 0,
              letterSpacing: '-0.02em',
              whiteSpace: 'nowrap',
              overflow: 'hidden',
              textOverflow: 'ellipsis',
            }}>
              {match.other?.full_name}{match.other?.age ? `, ${match.other?.age}` : ''}
            </h4>
            {isVerified && (
              <ShieldCheck size={14} color="#059669" fill="#D1FAE5" style={{ flexShrink: 0 }} />
            )}
          </div>

          {timeStr && (
            <span style={{
              fontSize: 12,
              fontWeight: hasUnread ? 750 : 500,
              color: hasUnread ? '#FF6A39' : '#9CA3AF',
              flexShrink: 0,
            }}>
              {timeStr}
            </span>
          )}
        </div>

        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 }}>
          <p style={{
            fontSize: 13,
            color: hasUnread ? '#1C1917' : '#78716C',
            fontWeight: hasUnread ? 700 : 500,
            margin: 0,
            whiteSpace: 'nowrap',
            overflow: 'hidden',
            textOverflow: 'ellipsis',
            flex: 1,
          }}>
            {latestText ? (
              match.latestMessage.sender_id === myId ? (
                <>
                  <span style={{ color: '#9CA3AF', fontWeight: 500 }}>You: </span>
                  <span>{latestText}</span>
                </>
              ) : (
                latestText
              )
            ) : (
              <span style={{ color: '#FF6A39', fontWeight: 650 }}>
                Matched • Tap to say hi 👋
              </span>
            )}
          </p>

          {hasUnread ? (
            <div style={{
              minWidth: 20,
              height: 20,
              padding: '0 6px',
              borderRadius: 10,
              background: '#FF451A',
              color: '#FFFFFF',
              fontSize: 11,
              fontWeight: 800,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              flexShrink: 0,
              boxShadow: '0 2px 8px rgba(255, 69, 26, 0.35)',
            }}>
              {match.unreadCount > 9 ? '9+' : match.unreadCount}
            </div>
          ) : (
            <ChevronRight size={15} color="#D1D5DB" style={{ flexShrink: 0 }} />
          )}
        </div>
      </div>
    </div>
  );
});

export default function MatchesPage() {
  const router = useRouter();
  const [activeTab, setActiveTab] = useState<'matches' | 'likes'>(() => {
    if (typeof window !== 'undefined') {
      const params = new URLSearchParams(window.location.search);
      return params.get('tab') === 'likes' ? 'likes' : 'matches';
    }
    return 'matches';
  });
  const [likesSubTab, setLikesSubTab] = useState<'likes' | 'matches'>('likes');
  const [matches, setMatches] = useState<any[]>(() => {
    try {
      const cached = readPersistedCache('cupid_matches_data');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed.matches)) return parsed.matches;
      }
    } catch {}
    return [];
  });
  const [likesYou, setLikesYou] = useState<any[]>(() => {
    try {
      const cached = readPersistedCache('cupid_matches_data');
      if (cached) {
        const parsed = JSON.parse(cached);
        if (Array.isArray(parsed.likesYou)) return parsed.likesYou;
      }
    } catch {}
    return [];
  });
  const [loading, setLoading] = useState(() => {
    try {
      const cached = readPersistedCache('cupid_matches_data');
      if (cached) return false;
    } catch {}
    return true;
  });
  const [myId, setMyId] = useState('');
  const [authVerified, setAuthVerified] = useState(() => hasColdBooted());
  const [showColdSplash, setShowColdSplash] = useState(() => !hasColdBooted());
  const [splashExiting, setSplashExiting] = useState(false);
  const [myProfile, setMyProfile] = useState<any>(null);
  const [showMatchModal, setShowMatchModal] = useState(false);
  const [matchedProfile, setMatchedProfile] = useState<any>(null);
  const [matchId, setMatchId] = useState<string | null>(null);
  const [onlineUsers, setOnlineUsers] = useState<string[]>([]);
  const [previewUser, setPreviewUser] = useState<any>(null);
  const [matchingProfileId, setMatchingProfileId] = useState<string | null>(null);
  const [matchAnimPhase, setMatchAnimPhase] = useState<'idle' | 'orange_down' | 'white_up'>('idle');
  const [passingProfileIds, setPassingProfileIds] = useState<string[]>([]);
  const [activeChatMatch, setActiveChatMatch] = useState<any | null>(null);
  const [isClosingChat, setIsClosingChat] = useState(false);

  const activeChatMatchRef = useRef<any | null>(null);
  const isClosingChatRef = useRef<boolean>(false);
  const savedScrollYRef = useRef<number>(0);
  const matchesScrollRef = useRef<HTMLDivElement>(null);
  const ignoreNextPopstateRef = useRef<boolean>(false);
  const loadThrottleTimerRef = useRef<any>(null);
  const lastLoadTimeRef = useRef<number>(0);
  const prefetchedMessagesMapRef = useRef<{ [matchId: string]: any[] }>({});
  const myUserIdRef = useRef<string>('');
  const myMatchIdsRef = useRef<Set<string>>(new Set());
  const dismissedLikeIdsRef = useRef<Set<string>>(new Set());
  const hasStaggeredChatsRef = useRef<boolean>(false);
  const hasStaggeredLikesRef = useRef<boolean>(false);
  const hasStaggeredMatchesGridRef = useRef<boolean>(false);

  useEffect(() => {
    if (activeTab === 'matches' && matches.length > 0) {
      hasStaggeredChatsRef.current = true;
    }
    if (activeTab === 'likes' && likesSubTab === 'matches' && matches.length > 0) {
      hasStaggeredMatchesGridRef.current = true;
    }
    if (activeTab === 'likes' && likesSubTab === 'likes' && likesYou.length > 0) {
      hasStaggeredLikesRef.current = true;
    }
  }, [activeTab, likesSubTab, matches.length, likesYou.length]);

  const loadData = async (force = false) => {
    try {
      let sessionUser = null;
      try {
        const { data: { session } } = await supabase.auth.getSession();
        sessionUser = session?.user || null;
      } catch {}

      if (!sessionUser) {
        const { data: { user } } = await supabase.auth.getUser();
        sessionUser = user;
      }

      if (!sessionUser) {
        clearClientSessionCache();
        router.replace('/login');
        return;
      }

      const user = sessionUser;
      myUserIdRef.current = user.id;
      const storedDismissed = readDismissedLikeIds(user.id);
      storedDismissed.forEach((id) => dismissedLikeIdsRef.current.add(id));
      setMyId(user.id);
      setAuthVerified(true);

      const result = await fetchWithSwr(
        `matches:${user.id}`,
        async () => {
          const [me, matchesRes, likesRes] = await Promise.all([
            fetchWithSwr(
              `me:${user.id}`,
              async () => {
                const { data } = await supabase.from('profiles').select('*').eq('id', user.id).single();
                return data;
              },
              { staleTimeMs: 60_000, force }
            ),
            supabase.from('matches').select('*').or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`).order('created_at', { ascending: false }),
            supabase.from('likes').select('*').eq('to_user_id', user.id).order('created_at', { ascending: false }),
          ]);

          if (!me) return { missingProfile: true } as any;
          if (isPlanExpired(me)) return { expired: true } as any;
          if (me.status !== 'approved') return { pending: true } as any;

          const rawMatches = matchesRes.data || [];
          const rawLikes = likesRes.data || [];
          const partnerIds = rawMatches.map((m: any) => m.user1_id === user.id ? m.user2_id : m.user1_id);
          const likerIds = rawLikes.map((l: any) => l.from_user_id);
          const allUserIds = Array.from(new Set([...partnerIds, ...likerIds]));
          const matchIds = rawMatches.map((m: any) => m.id);

          const msgFetchLimit = Math.max(120, matchIds.length * 20);
          const [latestMsgsRes, unreadRes, profilesRes] = await Promise.all([
            matchIds.length > 0
              ? supabase.from('messages').select('*').in('match_id', matchIds).order('created_at', { ascending: false }).limit(msgFetchLimit)
              : Promise.resolve({ data: [] }),
            matchIds.length > 0
              ? supabase.from('messages').select('match_id, id').in('match_id', matchIds).neq('sender_id', user.id).eq('read', false)
              : Promise.resolve({ data: [] }),
            allUserIds.length > 0
              ? supabase.from('profiles').select('id, full_name, age, gender, city, occupation, photos, bio, prompts').in('id', allUserIds)
              : Promise.resolve({ data: [] })
          ]);

          const unreadCounts: { [key: string]: number } = {};
          (unreadRes.data || []).forEach((msg: any) => {
            unreadCounts[msg.match_id] = (unreadCounts[msg.match_id] || 0) + 1;
          });

          const latestMessagesMap: { [key: string]: any } = {};
          const byMatchDesc: { [key: string]: any[] } = {};
          (latestMsgsRes.data || []).forEach((msg: any) => {
            if (!latestMessagesMap[msg.match_id]) latestMessagesMap[msg.match_id] = msg;
            if (!byMatchDesc[msg.match_id]) byMatchDesc[msg.match_id] = [];
            if (byMatchDesc[msg.match_id].length < 40) byMatchDesc[msg.match_id].push(msg);
          });

          const profilesMap: { [key: string]: any } = {};
          (profilesRes.data || []).forEach((p: any) => {
            profilesMap[p.id] = p;
          });

          return {
            me,
            matchIds,
            rawMatches,
            rawLikes,
            unreadCounts,
            latestMessagesMap,
            byMatchDesc,
            profilesMap,
          };
        },
        { staleTimeMs: 60_000, force }
      );

      if (result?.missingProfile) { router.replace('/signup'); return; }
      if (result?.expired) {
        invalidateUserDataCaches();
        toast.error('Your membership has expired! Renew your plan to view your matches and likes.');
        router.replace('/payment');
        return;
      }
      if (result?.pending) {
        invalidateUserDataCaches();
        router.replace('/pending');
        return;
      }

      const { me, matchIds, rawMatches, rawLikes, unreadCounts, latestMessagesMap, byMatchDesc, profilesMap } = result;
      setMyProfile(me);
      myMatchIdsRef.current = new Set(matchIds);

      Object.keys(byMatchDesc).forEach((id) => {
        byMatchDesc[id].reverse();
      });
      prefetchedMessagesMapRef.current = byMatchDesc;

      const openChatId = activeChatMatchRef.current?.id;
      const enrichedMatches = rawMatches.map((m: any) => {
        const otherId = m.user1_id === user.id ? m.user2_id : m.user1_id;
        const latestMsg = latestMessagesMap[m.id] || null;
        const otherProf = profilesMap[otherId] || {
          id: otherId,
          full_name: 'Cupid Match',
          age: '',
          city: '',
          occupation: '',
          photos: [],
        };
        return {
          ...m,
          other: otherProf,
          unreadCount: openChatId === m.id ? 0 : (unreadCounts[m.id] || 0),
          latestMessage: latestMsg,
          sortTime: latestMsg ? new Date(latestMsg.created_at).getTime() : new Date(m.created_at).getTime(),
        };
      });

      // Sort by sortTime descending so most active conversation is at the top
      enrichedMatches.sort((a: any, b: any) => b.sortTime - a.sortTime);

      setMatches(enrichedMatches);

      // Keep top chat routes prefetched as fallback for deep links / external triggers
      enrichedMatches.slice(0, 5).forEach((m: any) => {
        router.prefetch(`/chat/${m.id}`);
      });

      // Filter out profiles that are already matched
      const matchedUserIds = new Set(enrichedMatches.map((m: any) => m.other?.id).filter(Boolean));
      // Parse elite likes metadata from current user profile
      let eliteMap: { [key: string]: number } = {};
      try {
        const elitePrompt = me.prompts?.find((p: any) => p.question === '_metadata_elite_likes');
        if (elitePrompt) {
          eliteMap = JSON.parse(elitePrompt.answer || '{}');
        }
      } catch (e) {}

      const incomingLikesList = rawLikes
        .map((l: any) => {
          const prof = profilesMap[l.from_user_id];
          if (!prof) return null;
          const score = Number(l.elite_score) || eliteMap[l.from_user_id] || 0;
          return {
            ...prof,
            elite_score: score,
          };
        })
        .filter((u: any) => u && !matchedUserIds.has(u.id) && !dismissedLikeIdsRef.current.has(u.id));

      // Sort: Highest Elite Like score to the VERY TOP! Then verified, then rest
      incomingLikesList.sort((a: any, b: any) => {
        const scoreA = a.elite_score || 0;
        const scoreB = b.elite_score || 0;
        if (scoreB !== scoreA) {
          return scoreB - scoreA;
        }
        const aVerified = a.prompts?.find((p: any) => p.question === '_metadata_verified')?.answer === 'true';
        const bVerified = b.prompts?.find((p: any) => p.question === '_metadata_verified')?.answer === 'true';
        if (aVerified && !bVerified) return -1;
        if (!aVerified && bVerified) return 1;
        return 0;
      });

      setLikesYou(incomingLikesList);

      // Warm top avatars & like cards immediately so switching between Likes and Chats shows photos instantly
      enrichedMatches.slice(0, 8).forEach((m: any) => {
        if (m.other?.photos?.[0]) preloadDecodedImage(m.other.photos[0]);
      });
      incomingLikesList.slice(0, 8).forEach((p: any) => {
        if (p.photos?.[0]) preloadDecodedImage(p.photos[0]);
      });
      
      // Persist in persistent cache for instant cold app reopen & zero tab delay
      writePersistedCache('cupid_matches_data', JSON.stringify({
        myId: user.id,
        matches: enrichedMatches,
        likesYou: incomingLikesList,
        timestamp: Date.now()
      }));
    } catch (e) {
      console.error("Error loading matches page data:", e);
    } finally {
      setLoading(false);
    }
  };

  const useIsomorphicLayoutEffect = typeof window !== 'undefined' ? useLayoutEffect : useEffect;

  useIsomorphicLayoutEffect(() => {
    if (!hasStoredSession()) {
      clearClientSessionCache();
      router.replace('/login');
      return;
    }
    const cachedNavProfile = readPersistedCache('cupid_nav_profile');
    if (cachedNavProfile) {
      try {
        if (isPlanExpired(JSON.parse(cachedNavProfile))) {
          invalidateUserDataCaches();
          router.replace('/payment');
          return;
        }
      } catch {}
    }
    setAuthVerified(true);

    // 1. Instantly load from persisted cache synchronously before paint to prevent blank flash
    const cached = readPersistedCache('cupid_matches_data');
    if (cached) {
      try {
        const { myId: cachedMyId, matches: cachedMatches, likesYou: cachedLikes } = JSON.parse(cached);
        const dismissed = cachedMyId ? readDismissedLikeIds(cachedMyId) : dismissedLikeIdsRef.current;
        dismissed.forEach((id) => dismissedLikeIdsRef.current.add(id));
        if (cachedMatches || cachedLikes) {
          setMatches(cachedMatches || []);
          const filteredLikes = (cachedLikes || []).filter((p: any) => p && !dismissedLikeIdsRef.current.has(p.id));
          setLikesYou(filteredLikes);
          setLoading(false);
          (cachedMatches || []).slice(0, 8).forEach((m: any) => {
            if (m.other?.photos?.[0]) preloadDecodedImage(m.other.photos[0]);
          });
          filteredLikes.slice(0, 8).forEach((p: any) => {
            if (p.photos?.[0]) preloadDecodedImage(p.photos[0]);
          });
        }
      } catch (e) {
        console.error("Failed to parse cached matches data", e);
      }
    }
  }, [router]);

  const openChatOverlay = useCallback((match: any) => {
    if (activeChatMatchRef.current || isClosingChatRef.current) return;
    savedScrollYRef.current = matchesScrollRef.current ? matchesScrollRef.current.scrollTop : 0;

    setMatches(prev => prev.map(m => m.id === match.id ? { ...m, unreadCount: 0 } : m));

    const prefetchedMsgs = prefetchedMessagesMapRef.current[match.id] || [];
    const chatObj = { ...match, prefetchedMessages: prefetchedMsgs };

    activeChatMatchRef.current = chatObj;
    isClosingChatRef.current = false;
    setIsClosingChat(false);
    setActiveChatMatch(chatObj);
    if (typeof document !== 'undefined') {
      document.body.style.overflow = 'hidden';
    }

    if (typeof window !== 'undefined') {
      const currentHash = window.location.hash || '';
      if (!currentHash.startsWith('#chat=')) {
        window.history.pushState(
          { ...(window.history.state || {}), cupidChatId: match.id },
          '',
          window.location.pathname + window.location.search + `#chat=${match.id}`
        );
      }
    }
  }, []);

  const closeChatOverlay = useCallback((fromPopstate = false) => {
    if (!activeChatMatchRef.current || isClosingChatRef.current) return;
    isClosingChatRef.current = true;

    // Restore original /matches scrollY behind the opaque sheet BEFORE sliding out
    if (matchesScrollRef.current) {
      matchesScrollRef.current.scrollTop = savedScrollYRef.current;
    }

    setIsClosingChat(true);

    setTimeout(() => {
      activeChatMatchRef.current = null;
      isClosingChatRef.current = false;
      setActiveChatMatch(null);
      setIsClosingChat(false);
      if (typeof document !== 'undefined') {
        document.body.style.overflow = '';
      }

      if (!fromPopstate && typeof window !== 'undefined' && window.location.hash.startsWith('#chat=')) {
        ignoreNextPopstateRef.current = true;
        window.history.back();
        setTimeout(() => { ignoreNextPopstateRef.current = false; }, 220);
      }
    }, 250);
  }, []);

  const handleChatMessageActivity = useCallback((chatId: string, latestMsg: any) => {
    if (!latestMsg) return;
    const prevList = prefetchedMessagesMapRef.current[chatId] || [];
    if (!prevList.some((m: any) => m.id === latestMsg.id)) {
      prefetchedMessagesMapRef.current[chatId] = [...prevList, latestMsg].slice(-40);
    }
    setMatches(prev => {
      let found = false;
      const updated = prev.map(m => {
        if (m.id !== chatId) return m;
        found = true;
        return {
          ...m,
          latestMessage: latestMsg,
          unreadCount: 0,
          sortTime: new Date(latestMsg.created_at || Date.now()).getTime(),
        };
      });
      return found ? updated.sort((a, b) => b.sortTime - a.sortTime) : prev;
    });
  }, []);

  const handleChatMatchRemoved = useCallback((chatId: string) => {
    setMatches(prev => prev.filter(m => m.id !== chatId));
  }, []);

  useEffect(() => {
    if (!hasStoredSession()) return;

    if (typeof window !== 'undefined') {
      const bgImg = new window.Image();
      bgImg.src = '/chat-bg.png';
      if (window.location.hash.startsWith('#chat=')) {
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    }

    const scheduleLoadData = (force = true) => {
      const now = Date.now();
      const elapsed = now - lastLoadTimeRef.current;
      if (elapsed >= 3500 && !loadThrottleTimerRef.current) {
        lastLoadTimeRef.current = now;
        loadData(force);
        return;
      }
      if (!loadThrottleTimerRef.current) {
        loadThrottleTimerRef.current = setTimeout(() => {
          loadThrottleTimerRef.current = null;
          lastLoadTimeRef.current = Date.now();
          loadData(force);
        }, Math.max(500, 3500 - elapsed));
      }
    };

    // Sync activeTab with URL search param & handle hardware Back on chat overlay
    const syncTabFromUrl = () => {
      if (typeof window !== 'undefined') {
        const params = new URLSearchParams(window.location.search);
        const tab = params.get('tab');
        if (tab === 'likes') {
          setActiveTab('likes');
          setLikesSubTab('likes');
        } else if (tab === 'matches' || tab === 'chats') {
          setActiveTab('matches');
        }
      }
    };
    const handlePopState = () => {
      if (ignoreNextPopstateRef.current) {
        ignoreNextPopstateRef.current = false;
        return;
      }
      if (activeChatMatchRef.current && (!window.location.hash || !window.location.hash.startsWith('#chat='))) {
        closeChatOverlay(true);
        return;
      }
      syncTabFromUrl();
    };
    syncTabFromUrl();
    window.addEventListener('popstate', handlePopState);

    // Instant internal tab switch listener (from bottom navbar)
    const handleTabSwitchEvent = (e: any) => {
      if (e.detail === 'likes') {
        setActiveTab('likes');
        setLikesSubTab('likes');
      } else if (e.detail === 'matches' || e.detail === 'chats') {
        setActiveTab('matches');
      }
    };
    window.addEventListener('cupid-switch-match-tab', handleTabSwitchEvent);

    // Live refresh event from push notifications & global broadcasts
    const handleRefreshEvent = () => {
      scheduleLoadData();
    };
    window.addEventListener('cupid-refresh-matches', handleRefreshEvent);

    // Instant optimistic update on incoming message from broadcast
    const handleNewMessageEvent = (e: any) => {
      const payload = e.detail;
      if (payload && payload.type === 'message') {
        setMatches(prevMatches => {
          let matched = false;
          const updated = prevMatches.map(m => {
            const isMatch = (payload.url && payload.url.includes(m.id)) ||
                            (payload.senderId && (m.user1_id === payload.senderId || m.user2_id === payload.senderId));
            if (isMatch) {
              matched = true;
              const isOpen = activeChatMatchRef.current?.id === m.id;
              return {
                ...m,
                latestMessage: {
                  id: 'incoming-' + Date.now(),
                  content: payload.body || 'New message',
                  sender_id: payload.senderId,
                  created_at: new Date().toISOString()
                },
                unreadCount: isOpen ? 0 : (m.unreadCount || 0) + 1,
                sortTime: Date.now()
              };
            }
            return m;
          });
          if (matched) {
            return updated.sort((a, b) => b.sortTime - a.sortTime);
          }
          return prevMatches;
        });
      }
      scheduleLoadData();
    };
    window.addEventListener('cupid-new-message-received', handleNewMessageEvent);

    // Re-sync only if 60s+ stale when returning to tab (throttles revalidateOnFocus)
    const handleVisibilityChange = () => {
      if (document.visibilityState === 'visible') {
        if (Date.now() - lastLoadTimeRef.current >= 60_000) {
          scheduleLoadData(false);
        }
      }
    };
    document.addEventListener('visibilitychange', handleVisibilityChange);

    // Periodic gentle refresh every 60 seconds (only while tab/app is visible, respecting SWR staleTime)
    const intervalTimer = setInterval(() => {
      if (document.visibilityState === 'visible') {
        scheduleLoadData(false);
      }
    }, 60000);

    // 2. Load from SWR in-memory cache if < 60s fresh (0 redundant queries on tab switch!), else refresh silently
    lastLoadTimeRef.current = Date.now();
    loadData(false);

    const dbSub = supabase
      .channel('matches-db-changes')
      .on('postgres_changes', { event: '*', schema: 'public', table: 'matches' }, (payload: any) => {
        const row = payload?.new || payload?.old;
        if (row && myUserIdRef.current && row.user1_id !== myUserIdRef.current && row.user2_id !== myUserIdRef.current) return;
        scheduleLoadData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'likes' }, (payload: any) => {
        const row = payload?.new || payload?.old;
        if (row && myUserIdRef.current && row.to_user_id !== myUserIdRef.current && row.from_user_id !== myUserIdRef.current) return;
        scheduleLoadData();
      })
      .on('postgres_changes', { event: '*', schema: 'public', table: 'messages' }, (payload: any) => {
        const matchRowId = payload?.new?.match_id || payload?.old?.match_id;
        if (matchRowId && myMatchIdsRef.current.size > 0 && !myMatchIdsRef.current.has(matchRowId)) return;
        scheduleLoadData();
      })
      .subscribe();

    let presenceChannel: any;
    const setupPresence = async () => {
      const session = (await supabase.auth.getSession()).data.session;
      const user = session?.user;
      if (!user) return;
      presenceChannel = supabase.channel('online-users', { config: { presence: { key: user.id } } });
      presenceChannel.on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.presenceState();
        setOnlineUsers(Object.keys(state));
      });
      presenceChannel.subscribe(async (status: string) => {
        if (status === 'SUBSCRIBED') await presenceChannel.track({ online_at: new Date().toISOString() });
      });
    };
    setupPresence();

    return () => {
      window.removeEventListener('popstate', handlePopState);
      window.removeEventListener('cupid-switch-match-tab', handleTabSwitchEvent);
      window.removeEventListener('cupid-refresh-matches', handleRefreshEvent);
      window.removeEventListener('cupid-new-message-received', handleNewMessageEvent);
      document.removeEventListener('visibilitychange', handleVisibilityChange);
      clearInterval(intervalTimer);
      if (loadThrottleTimerRef.current) clearTimeout(loadThrottleTimerRef.current);
      supabase.removeChannel(dbSub);
      if (presenceChannel) supabase.removeChannel(presenceChannel);
    };
  }, [closeChatOverlay]);

  const handleLikeBack = async (profile: any) => {
    if (matchingProfileId) return;
    const prevLikesSnapshot = likesYou;
    const prevMatchesSnapshot = matches;
    setMatchingProfileId(profile.id);
    setMatchAnimPhase('orange_down');

    // Trigger white frosted blur sliding up from bottom after 320ms
    setTimeout(() => {
      setMatchAnimPhase('white_up');
    }, 320);

    // Parallel database match creation
    const matchPromise = (async (): Promise<{ ok: boolean; matchId: string | null }> => {
      try {
        const { error: likeErr } = await supabase.from('likes').insert({ from_user_id: myId, to_user_id: profile.id });
        if (likeErr && !likeErr.message?.includes('duplicate')) throw likeErr;
        const { data: matchData, error: matchError } = await supabase
          .from('matches')
          .insert({ user1_id: myId, user2_id: profile.id })
          .select('id')
          .maybeSingle();
        if (matchError) throw matchError;

        const newMatchId = matchData?.id || null;
        invalidateSwrPrefix(`matches:${myId}`);

        // Trigger Match push notification
        fetch('/api/push-notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipientId: profile.id,
            senderId: myId,
            type: 'match',
            senderName: myProfile?.full_name || 'Someone',
            url: newMatchId ? `/chat/${newMatchId}` : '/matches',
          })
        }).catch(err => console.error('Error triggering match push:', err));

        return { ok: true, matchId: newMatchId };
      } catch (err: any) {
        console.error('Match creation error:', err);
        return { ok: false, matchId: null };
      }
    })();

    // Exactly 1.5 seconds cinematic transition
    setTimeout(async () => {
      const { ok, matchId: newMatchId } = await matchPromise;
      if (!ok) {
        setLikesYou(prevLikesSnapshot);
        setMatches(prevMatchesSnapshot);
        setMatchingProfileId(null);
        setMatchAnimPhase('idle');
        toast.error('Could not complete match. Please try again.');
        return;
      }

      // 1. Remove from likesYou list
      setLikesYou(prev => prev.filter(p => p.id !== profile.id));

      // 2. Add to matches list immediately so it appears at top of Matches tab
      const newMatchItem = {
        id: newMatchId || `match_${Date.now()}`,
        user1_id: myId,
        user2_id: profile.id,
        created_at: new Date().toISOString(),
        unreadCount: 0,
        latestMessage: null,
        other: profile,
      };
      setMatches(prev => {
        const filtered = prev.filter(m => m.other?.id !== profile.id);
        return [newMatchItem, ...filtered];
      });

      // Update persisted cache
      try {
        const cached = readPersistedCache('cupid_matches_data');
        const parsed = cached ? JSON.parse(cached) : {};
        writePersistedCache('cupid_matches_data', JSON.stringify({
          ...parsed,
          matches: [newMatchItem, ...(parsed.matches || []).filter((m: any) => m.other?.id !== profile.id)],
          likesYou: (parsed.likesYou || []).filter((p: any) => p.id !== profile.id),
        }));
      } catch {}

      // Reset animation state
      setMatchingProfileId(null);
      setMatchAnimPhase('idle');

      // 3. Open celebratory "You are Matched" screen!
      setMatchedProfile(profile);
      setMatchId(newMatchId);
      setShowMatchModal(true);
    }, 1500);
  };

  const handleSkipLike = (profileId: string) => {
    const activeUid = myId || myUserIdRef.current;
    // 1. Immediately mark dismissed locally so refetches / tab switches never bring it back
    dismissedLikeIdsRef.current.add(profileId);
    if (activeUid) {
      saveDismissedLikeId(activeUid, profileId);
    }

    // 2. Immediately trigger smooth exit animation & sync in-memory cache
    setPassingProfileIds(prev => (prev.includes(profileId) ? prev : [...prev, profileId]));
    try {
      const cached = readPersistedCache('cupid_matches_data');
      if (cached) {
        const parsed = JSON.parse(cached);
        writePersistedCache('cupid_matches_data', JSON.stringify({
          ...parsed,
          likesYou: (parsed.likesYou || []).filter((p: any) => p.id !== profileId),
        }));
      }
    } catch {}

    // 3. Background database deletion (.select('id') detects silent 0-row RLS deletes)
    if (activeUid) {
      (async () => {
        try {
          const { data: deletedRows, error } = await supabase
            .from('likes')
            .delete()
            .eq('from_user_id', profileId)
            .eq('to_user_id', activeUid)
            .select('id');
          if (error) {
            console.warn('Could not delete like row (kept dismissed locally):', error.message);
          } else if (!deletedRows || deletedRows.length === 0) {
            // Keep dismissed ID in local fallback so card never reappears even if RLS blocked delete
            console.warn('Like delete affected 0 rows; persisted client-side dismiss fallback.');
          }
          invalidateSwrPrefix(`matches:${activeUid}`);
        } catch (err) {
          console.warn('Error removing like in background (kept dismissed locally):', err);
        }
      })();
    }

    // 4. Smoothly remove card from state after exit animation finishes
    setTimeout(() => {
      setLikesYou(prev => prev.filter(p => p.id !== profileId));
      setPassingProfileIds(prev => prev.filter(id => id !== profileId));
    }, 320);
  };

  const handlePreviewUser = useCallback((other: any) => {
    setPreviewUser(other);
  }, []);

  const formatTime = formatMatchTime;

  const BG = `@keyframes meshMove{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}.mesh-bg{background:radial-gradient(ellipse at 0% 0%,#ffd6e8 0%,transparent 55%),radial-gradient(ellipse at 100% 0%,#ffe5c8 0%,transparent 50%),radial-gradient(ellipse at 50% 100%,#f0d6ff 0%,transparent 55%),radial-gradient(ellipse at 100% 100%,#ffc8b8 0%,transparent 50%),#FDF8F5;background-size:200% 200%;animation:meshMove 14s ease-in-out infinite}`;

  useEffect(() => {
    if (!showColdSplash || splashExiting) return;
    if (authVerified && !loading) {
      markColdBooted();
      setSplashExiting(true);
      const t = window.setTimeout(() => {
        setShowColdSplash(false);
      }, 260);
      return () => window.clearTimeout(t);
    }
  }, [authVerified, loading, showColdSplash, splashExiting]);

  if (!authVerified || (showColdSplash && loading)) {
    return <CupidSplash />;
  }

  return (
    <AppShell style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', position: 'relative', background: '#FCFAF6' }}>
      {showColdSplash && splashExiting && <CupidSplash exiting />}
      <QuestionPhotoBackground currentStep={1} />
      <style>{`
        .matches-page-content {
          padding: calc(14px + env(safe-area-inset-top, 0px)) 16px 28px !important;
        }
        @media (min-width: 768px) {
          .matches-page-content {
            padding-top: 24px !important;
          }
        }
      `}</style>
      <ScreenScroll scrollRef={matchesScrollRef}>
      <div key={activeTab} className="matches-page-content cupid-tab-enter" style={{ maxWidth: 720, margin: '0 auto', padding: 'calc(14px + env(safe-area-inset-top, 0px)) 16px 28px', position: 'relative', zIndex: 10 }}>
        
        {/* ─── CHATS HEADER (Only on Chats screen) ─── */}
        {activeTab === 'matches' && (
          <div style={{ marginBottom: 20 }}>
            <h1 style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: 28, fontWeight: 900, color: '#111827', margin: 0, letterSpacing: '-0.03em' }}>
              Chats
            </h1>
            <p style={{ fontSize: 13, color: '#6B7280', margin: '4px 0 0', fontWeight: 500 }}>
              Your mutual matches and conversations
            </p>
          </div>
        )}

        {/* ─── LIKES HEADER & SUBTABS (Only on Likes screen) ─── */}
        {activeTab === 'likes' && (
          <div style={{ marginBottom: 20 }}>
            <h1 style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: 28, fontWeight: 900, color: '#111827', margin: '0 0 14px', letterSpacing: '-0.03em' }}>
              Likes
            </h1>
            
            {/* Hinge style pill toggle between Likes You and Matches */}
            <div style={{
              display: 'inline-flex',
              gap: 6,
              background: '#FFFFFF',
              padding: '4px',
              borderRadius: 999,
              border: '1.5px solid rgba(0, 0, 0, 0.06)',
              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)',
            }}>
              <button 
                className="cupid-press"
                onClick={() => setLikesSubTab('likes')} 
                style={{
                  padding: '7px 18px',
                  borderRadius: 999,
                  border: 'none',
                  fontSize: 13,
                  fontWeight: likesSubTab === 'likes' ? 750 : 600,
                  cursor: 'pointer',
                  transition: 'transform var(--motion-fast) var(--ease-out), background-color var(--motion-base) var(--ease-out), color var(--motion-base) var(--ease-out)',
                  background: likesSubTab === 'likes' ? '#111827' : 'transparent',
                  color: likesSubTab === 'likes' ? '#FFFFFF' : '#6B7280',
                  boxShadow: likesSubTab === 'likes' ? '0 4px 12px rgba(17, 24, 39, 0.18)' : 'none',
                }}
              >
                Likes You{!loading ? ` (${likesYou.length})` : ''}
              </button>
              <button 
                className="cupid-press"
                onClick={() => setLikesSubTab('matches')} 
                style={{
                  padding: '7px 18px',
                  borderRadius: 999,
                  border: 'none',
                  fontSize: 13,
                  fontWeight: likesSubTab === 'matches' ? 750 : 600,
                  cursor: 'pointer',
                  transition: 'transform var(--motion-fast) var(--ease-out), background-color var(--motion-base) var(--ease-out), color var(--motion-base) var(--ease-out)',
                  background: likesSubTab === 'matches' ? '#111827' : 'transparent',
                  color: likesSubTab === 'matches' ? '#FFFFFF' : '#6B7280',
                  boxShadow: likesSubTab === 'matches' ? '0 4px 12px rgba(17, 24, 39, 0.18)' : 'none',
                }}
              >
                Matches{!loading ? ` (${matches.length})` : ''}
              </button>
            </div>
          </div>
        )}

        {loading ? (
          <MatchesSkeleton mode={activeTab === 'likes' && likesSubTab === 'likes' ? 'likes' : 'chats'} />
        ) : (
          <div>
            {/* MUTUAL MATCHES / CHATS TAB */}
            <div className="cupid-tab-enter" style={{ display: (activeTab === 'matches' || (activeTab === 'likes' && likesSubTab === 'matches')) ? 'block' : 'none' }}>
              {matches.length === 0 ? (
                <div style={{
                  textAlign: 'center',
                  padding: '16px 20px 24px',
                  maxWidth: 380,
                  margin: '0 auto',
                }}>
                  <div style={{
                    width: 150,
                    height: 150,
                    margin: '0 auto 12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    WebkitMaskImage: 'radial-gradient(circle at center, black 60%, transparent 100%)',
                    maskImage: 'radial-gradient(circle at center, black 60%, transparent 100%)',
                  }}>
                    <SmoothImage
                      src="/cupid-empty-chats-transparent.png"
                      alt="No conversations yet"
                      waitForDecode={true}
                      style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                    />
                  </div>
                  <h3 style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: 20, fontWeight: 800, color: '#111827', margin: '0 0 6px', letterSpacing: '-0.02em' }}>
                    No conversations yet
                  </h3>
                  <p style={{ color: '#78716C', fontSize: 13, lineHeight: 1.45, margin: '0 auto 18px', maxWidth: 280, fontWeight: 500 }}>
                    When you and someone match, you can chat, send voice notes, and plan dates here!
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 260, margin: '0 auto' }}>
                    <button
                      className="cupid-press"
                      onClick={() => router.push('/browse')}
                      style={{
                        width: '100%',
                        height: 44,
                        borderRadius: 22,
                        background: '#0D5C58',
                        color: 'white',
                        border: 'none',
                        fontSize: 13,
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 7,
                        cursor: 'pointer',
                        boxShadow: '0 4px 14px rgba(13, 92, 88, 0.22)',
                        transition: 'transform var(--motion-fast) var(--ease-out)',
                      }}
                    >
                      <Zap size={15} fill="white" color="white" />
                      <span>Discover Profiles</span>
                    </button>
                    <button
                      className="cupid-press"
                      onClick={() => router.push('/browse?openPref=true')}
                      style={{
                        width: '100%',
                        height: 42,
                        borderRadius: 22,
                        background: 'transparent',
                        color: '#1C1917',
                        border: '1.5px solid rgba(28, 25, 23, 0.18)',
                        fontSize: 13,
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 7,
                        cursor: 'pointer',
                        transition: 'transform var(--motion-fast) var(--ease-out), border-color var(--motion-fast) var(--ease-out), color var(--motion-fast) var(--ease-out)',
                      }}
                    >
                      <Sparkles size={15} color="#FF6A39" />
                      <span>Tune Preferences</span>
                    </button>
                  </div>
                </div>
              ) : activeTab === 'matches' ? (
                /* ─── Premium Chat Logs List for Chats Tab ─── */
                <div style={{
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 8,
                }}>
                  {matches.map((match, matchIdx) => (
                    <ChatRowItem
                      key={match.id}
                      match={match}
                      matchIdx={matchIdx}
                      myId={myId}
                      isOnline={onlineUsers.includes(match.other?.id)}
                      shouldStagger={!hasStaggeredChatsRef.current && matchIdx < 10}
                      onOpenChat={openChatOverlay}
                      onPreview={handlePreviewUser}
                    />
                  ))}
                </div>
              ) : (
                /* Square Boxes Grid for Mutual Matches (Likes Tab) */
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, 1fr)',
                  gap: 12,
                }}>
                  {matches.map((match, gridIdx) => {
                    const isOnline = onlineUsers.includes(match.other?.id);
                    const isVerified = match.other?.prompts?.find((p: any) => p.question === '_metadata_verified')?.answer === 'true';
                    const latestText = match.latestMessage ? formatLatestMessageText(match.latestMessage.content) : null;
                    const shouldStaggerGrid = !hasStaggeredMatchesGridRef.current && gridIdx < 10;

                    return (
                      <div
                        key={match.id}
                        className={`cupid-press cupid-card-hover${shouldStaggerGrid ? ' cupid-stagger-item' : ''}`}
                        onClick={() => router.push(`/chat/${match.id}`)}
                        style={{
                          ...(shouldStaggerGrid ? ({ '--stagger-idx': gridIdx } as React.CSSProperties) : {}),
                          position: 'relative',
                          aspectRatio: '1 / 1.15',
                          borderRadius: 20,
                          overflow: 'hidden',
                          cursor: 'pointer',
                          background: '#E5E7EB',
                          boxShadow: '0 4px 18px rgba(0, 0, 0, 0.08)',
                          border: '1px solid rgba(28, 25, 23, 0.06)',
                          transition: 'transform var(--motion-fast) var(--ease-out)',
                          contentVisibility: 'auto',
                          containIntrinsicSize: '0 210px',
                        }}
                      >
                        {/* Full Bleed Profile Photo */}
                        <SmoothImage
                          src={match.other?.photos?.[0] || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=400&q=80'}
                          alt={match.other?.full_name || 'Match'}
                          loading={gridIdx < 4 ? 'eager' : 'lazy'}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />

                        {/* Top Floating Badges (Online Indicator & Unread Message Pill) */}
                        <div style={{
                          position: 'absolute',
                          top: 10,
                          left: 10,
                          right: 10,
                          display: 'flex',
                          justifyContent: 'space-between',
                          alignItems: 'center',
                          zIndex: 10,
                        }}>
                          {isOnline ? (
                            <div style={{
                              display: 'flex',
                              alignItems: 'center',
                              gap: 5,
                              background: 'rgba(17, 24, 39, 0.72)',
                              padding: '3px 8px',
                              borderRadius: 999,
                              border: '1px solid rgba(255,255,255,0.18)',
                            }}>
                              <span style={{ width: 7, height: 7, borderRadius: '50%', background: '#22C55E', boxShadow: '0 0 6px #22C55E' }} />
                              <span style={{ fontSize: 10, fontWeight: 700, color: 'white', letterSpacing: '0.02em' }}>Online</span>
                            </div>
                          ) : <span />}

                          {match.unreadCount > 0 && (
                            <div style={{
                              background: 'linear-gradient(135deg, #FF6A39 0%, #E11D48 100%)',
                              color: 'white',
                              fontSize: 10,
                              fontWeight: 800,
                              minWidth: 20,
                              height: 20,
                              borderRadius: 10,
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              padding: '0 6px',
                              boxShadow: '0 3px 10px rgba(255, 106, 57, 0.5)',
                            }}>
                              {match.unreadCount > 9 ? '9+' : match.unreadCount}
                            </div>
                          )}
                        </div>

                        {/* Seamless Feathered Frosted White Overlay (zero scrolling backdrop-blur jank) */}
                        <div style={{
                          position: 'absolute',
                          bottom: 0,
                          left: 0,
                          right: 0,
                          height: '66%',
                          background: 'linear-gradient(to top, rgba(255, 255, 255, 0.99) 0%, rgba(255, 255, 255, 0.92) 48%, rgba(255, 255, 255, 0.55) 75%, rgba(255, 255, 255, 0) 100%)',
                          pointerEvents: 'none',
                          zIndex: 1,
                        }} />

                        {/* Foreground Text & Action Content */}
                        <div style={{
                          position: 'absolute',
                          bottom: 0,
                          left: 0,
                          right: 0,
                          display: 'flex',
                          flexDirection: 'column',
                          justifyContent: 'flex-end',
                          padding: '16px 12px 10px',
                          boxSizing: 'border-box',
                          zIndex: 2,
                        }}>
                          {/* Name & Age & Verified & Quick Chat Button */}
                          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                            <div style={{ display: 'flex', alignItems: 'center', gap: 5, minWidth: 0 }}>
                              <h4 style={{
                                fontFamily: 'Plus Jakarta Sans, sans-serif',
                                fontSize: 15,
                                fontWeight: 800,
                                color: '#111827',
                                margin: 0,
                                letterSpacing: '-0.02em',
                                whiteSpace: 'nowrap',
                                overflow: 'hidden',
                                textOverflow: 'ellipsis',
                              }}>
                                {match.other?.full_name}, {match.other?.age}
                              </h4>
                              {isVerified && (
                                <ShieldCheck size={14} color="#059669" fill="#D1FAE5" style={{ flexShrink: 0 }} />
                              )}
                            </div>

                            {/* Quick Chat Bubble Button */}
                            <button
                              type="button"
                              className="cupid-press cupid-hover-scale"
                              onClick={(e) => {
                                e.stopPropagation();
                                router.push(`/chat/${match.id}`);
                              }}
                              title="Open Chat"
                              style={{
                                width: 26,
                                height: 26,
                                borderRadius: 10,
                                background: '#181716',
                                border: 'none',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                                cursor: 'pointer',
                                boxShadow: '0 2px 8px rgba(0, 0, 0, 0.15)',
                                transition: 'transform 100ms var(--ease-out)',
                              }}
                            >
                              <MessageCircle size={13} color="#FFFFFF" />
                            </button>
                          </div>

                          {/* Latest message snippet or status */}
                          <p style={{
                            fontSize: 11,
                            color: match.unreadCount > 0 ? '#FF6A39' : '#6B7280',
                            fontWeight: match.unreadCount > 0 ? 750 : 500,
                            margin: '3px 0 0',
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}>
                            {latestText ? (
                              match.latestMessage.sender_id === myId ? `You: ${latestText}` : latestText
                            ) : (
                              <span style={{ color: '#FF6A39', fontWeight: 650 }}>Matched • Tap to view profile</span>
                            )}
                          </p>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>

            {/* LIKES YOU TAB — always mounted, visibility toggled instantly via CSS */}
            <div className="cupid-tab-enter" style={{ display: (activeTab === 'likes' && likesSubTab === 'likes') ? 'block' : 'none' }}>
              {likesYou.length === 0 ? (
                <div style={{
                  textAlign: 'center',
                  padding: '16px 20px 24px',
                  maxWidth: 380,
                  margin: '0 auto',
                }}>
                  <div style={{
                    width: 150,
                    height: 150,
                    margin: '0 auto 12px',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    WebkitMaskImage: 'radial-gradient(circle at center, black 60%, transparent 100%)',
                    maskImage: 'radial-gradient(circle at center, black 60%, transparent 100%)',
                  }}>
                    <SmoothImage
                      src="/cupid-empty-likes-transparent.png"
                      alt="You're new, no likes yet"
                      waitForDecode={true}
                      style={{ width: '100%', height: '100%', objectFit: 'contain', display: 'block' }}
                    />
                  </div>
                  <h3 style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: 20, fontWeight: 800, color: '#111827', margin: '0 0 6px', letterSpacing: '-0.02em' }}>
                    You're new, no likes yet
                  </h3>
                  <p style={{ color: '#78716C', fontSize: 13, lineHeight: 1.45, margin: '0 auto 18px', maxWidth: 280, fontWeight: 500 }}>
                    When someone likes or sends you an Elite Like, their profile will appear here.
                  </p>
                  <div style={{ display: 'flex', flexDirection: 'column', gap: 8, maxWidth: 260, margin: '0 auto' }}>
                    <button
                      className="cupid-press"
                      onClick={() => router.push('/browse')}
                      style={{
                        width: '100%',
                        height: 44,
                        borderRadius: 22,
                        background: '#0D5C58',
                        color: 'white',
                        border: 'none',
                        fontSize: 13,
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 7,
                        cursor: 'pointer',
                        boxShadow: '0 4px 14px rgba(13, 92, 88, 0.22)',
                        transition: 'transform var(--motion-fast) var(--ease-out)',
                      }}
                    >
                      <Zap size={15} fill="white" color="white" />
                      <span>Discover People</span>
                    </button>
                    <button
                      className="cupid-press"
                      onClick={() => router.push('/my-profile')}
                      style={{
                        width: '100%',
                        height: 42,
                        borderRadius: 22,
                        background: 'transparent',
                        color: '#1C1917',
                        border: '1.5px solid rgba(28, 25, 23, 0.18)',
                        fontSize: 13,
                        fontWeight: 700,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        gap: 7,
                        cursor: 'pointer',
                        transition: 'transform var(--motion-fast) var(--ease-out), border-color var(--motion-fast) var(--ease-out), color var(--motion-fast) var(--ease-out)',
                      }}
                    >
                      <Sparkles size={15} color="#FF6A39" />
                      <span>Complete Profile</span>
                    </button>
                  </div>
                </div>
              ) : (
                <div style={{
                  display: 'grid',
                  gridTemplateColumns: 'repeat(2, 1fr)',
                  gap: 12,
                }}>
                  {likesYou.map((profile, likeIdx) => {
                    const isMatching = matchingProfileId === profile.id;
                    const isPassing = passingProfileIds.includes(profile.id);
                    const isVerified = profile.prompts?.find((p: any) => p.question === '_metadata_verified')?.answer === 'true';
                    const shouldStagger = !hasStaggeredLikesRef.current && likeIdx < 10;

                    return (
                      <div
                        key={profile.id}
                        className={`cupid-card-hover${shouldStagger ? ' cupid-stagger-item' : ''}`}
                        onClick={() => {
                          if (!isMatching && !isPassing) router.push(`/profile/${profile.id}`);
                        }}
                        style={{
                          ...(shouldStagger ? ({ '--stagger-idx': likeIdx } as React.CSSProperties) : {}),
                          position: 'relative',
                          aspectRatio: '1 / 1.28',
                          borderRadius: 20,
                          overflow: 'hidden',
                          cursor: isPassing ? 'default' : 'pointer',
                          background: '#E5E7EB',
                          boxShadow: isPassing ? 'none' : '0 4px 18px rgba(0, 0, 0, 0.08)',
                          border: '1px solid rgba(28, 25, 23, 0.08)',
                          transform: isPassing ? 'translate3d(0, 24px, 0) scale(0.88) rotate(-4deg)' : undefined,
                          opacity: isPassing ? 0 : 1,
                          pointerEvents: (isMatching || isPassing) ? 'none' : 'auto',
                          willChange: (isMatching || isPassing) ? 'transform, opacity' : 'auto',
                          transition: 'transform var(--motion-base) var(--ease-out), opacity var(--motion-base) var(--ease-out)',
                          contentVisibility: 'auto',
                          containIntrinsicSize: '0 230px',
                        }}
                      >
                        {/* Full Bleed Profile Photo */}
                        <SmoothImage
                          src={profile.photos?.[0] || 'https://images.unsplash.com/photo-1524504388940-b1c1722653e1?w=400&q=80'}
                          alt={profile.full_name || 'Like'}
                          loading={likeIdx < 4 ? 'eager' : 'lazy'}
                          style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
                        />

                        {/* Top Floating Badge */}
                        <div style={{
                          position: 'absolute',
                          top: 10,
                          left: 10,
                          zIndex: 5,
                          pointerEvents: 'none',
                        }}>
                          {profile.elite_score > 0 ? (
                            <div style={{
                              background: 'linear-gradient(135deg, #FF6A39 0%, #D946EF 100%)',
                              color: 'white',
                              padding: '3px 8px',
                              borderRadius: 999,
                              fontSize: 10,
                              fontWeight: 850,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4,
                              boxShadow: '0 3px 10px rgba(255,106,57,0.35)',
                              letterSpacing: '0.01em',
                            }}>
                              <Flame size={11} className="fill-white" />
                              <span>{profile.elite_score}%</span>
                            </div>
                          ) : (
                            <div style={{
                              background: 'rgba(17, 24, 39, 0.72)',
                              color: 'white',
                              padding: '3px 8px',
                              borderRadius: 999,
                              fontSize: 10,
                              fontWeight: 750,
                              display: 'flex',
                              alignItems: 'center',
                              gap: 4,
                              border: '1px solid rgba(255, 255, 255, 0.18)',
                              boxShadow: '0 2px 8px rgba(0, 0, 0, 0.2)',
                              letterSpacing: '0.01em',
                            }}>
                              <Heart size={10} fill="#FF6A39" color="#FF6A39" />
                              <span>Liked You</span>
                            </div>
                          )}
                        </div>

                        {/* Subtle Warm Ambient Glow */}
                        <div
                          style={{
                            position: 'absolute',
                            bottom: 0,
                            left: 0,
                            right: 0,
                            height: '52%',
                            background: 'radial-gradient(ellipse at bottom center, rgba(255, 106, 57, 0.18) 0%, rgba(255, 138, 76, 0.08) 50%, transparent 80%)',
                            pointerEvents: 'none',
                            zIndex: 1,
                          }}
                        />

                        {/* 1. Seamless Light Overlay with Soft Warm Peach Blush */}
                        <div
                          style={{
                            position: 'absolute',
                            bottom: 0,
                            left: 0,
                            right: 0,
                            height: '58%',
                            background: 'linear-gradient(to top, rgba(255, 255, 255, 0.99) 0%, rgba(255, 250, 247, 0.96) 42%, rgba(255, 238, 226, 0.65) 72%, rgba(255, 246, 240, 0.18) 90%, transparent 100%)',
                            transform: isMatching ? 'translate3d(0, 115%, 0)' : 'translate3d(0, 0%, 0)',
                            opacity: isMatching ? 0 : 1,
                            transition: 'transform 0.55s var(--ease-out), opacity 0.45s var(--ease-out)',
                            pointerEvents: 'none',
                            zIndex: 2,
                          }}
                        />

                        {/* 2. Rising White Frosted Overlay (Animates up when user clicks Match Back) */}
                        <div
                          style={{
                            position: 'absolute',
                            inset: 0,
                            background: 'linear-gradient(to top, rgba(255, 255, 255, 0.99) 0%, rgba(255, 255, 255, 0.96) 55%, rgba(255, 255, 255, 0.92) 100%)',
                            transform: (isMatching && matchAnimPhase === 'white_up') ? 'translate3d(0, 0%, 0)' : 'translate3d(0, 105%, 0)',
                            transition: 'transform 0.7s var(--ease-out)',
                            zIndex: 10,
                            display: 'flex',
                            flexDirection: 'column',
                            alignItems: 'center',
                            justifyContent: 'center',
                            gap: 8,
                            padding: 12,
                            textAlign: 'center',
                            pointerEvents: 'none',
                          }}
                        >
                          <div
                            style={{
                              width: 48,
                              height: 48,
                              borderRadius: '50%',
                              background: 'linear-gradient(135deg, #FF5A36 0%, #FF8A4C 100%)',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              boxShadow: '0 8px 24px rgba(255, 90, 54, 0.45)',
                              transform: (isMatching && matchAnimPhase === 'white_up') ? 'scale(1)' : 'scale(0.5)',
                              transition: 'transform 0.5s var(--ease-spring)',
                            }}
                          >
                            <Heart size={24} fill="white" color="white" />
                          </div>
                          <div>
                            <h4 style={{
                              margin: 0,
                              fontFamily: 'Plus Jakarta Sans, sans-serif',
                              fontSize: 15,
                              fontWeight: 800,
                              color: '#181716',
                              letterSpacing: '-0.02em',
                            }}>
                              It's a Match!
                            </h4>
                            <p style={{
                              margin: '2px 0 0',
                              fontSize: 11,
                              color: '#FF5A36',
                              fontWeight: 700,
                            }}>
                              Connecting...
                            </p>
                          </div>
                        </div>

                        {/* Foreground Text & Action Content */}
                        <div
                          style={{
                            position: 'absolute',
                            bottom: 0,
                            left: 0,
                            right: 0,
                            display: 'flex',
                            flexDirection: 'column',
                            justifyContent: 'flex-end',
                            padding: '12px 10px 10px',
                            boxSizing: 'border-box',
                            zIndex: 3,
                            transform: isMatching ? 'translate3d(0, 80px, 0)' : 'translate3d(0, 0, 0)',
                            opacity: isMatching ? 0 : 1,
                            transition: 'transform 0.45s var(--ease-out), opacity 0.4s var(--ease-out)',
                          }}
                        >
                          {/* Name, Age & Verified */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: 4, minWidth: 0 }}>
                            <h4 style={{
                              fontFamily: 'Plus Jakarta Sans, sans-serif',
                              fontSize: 14.5,
                              fontWeight: 800,
                              color: '#111827',
                              margin: 0,
                              letterSpacing: '-0.02em',
                              whiteSpace: 'nowrap',
                              overflow: 'hidden',
                              textOverflow: 'ellipsis',
                            }}>
                              {profile.full_name}, {profile.age}
                            </h4>
                            {isVerified && (
                              <ShieldCheck size={14} color="#059669" fill="#D1FAE5" style={{ flexShrink: 0 }} />
                            )}
                          </div>

                          {/* City / Location */}
                          <p style={{
                            fontSize: 11,
                            color: '#6B7280',
                            fontWeight: 600,
                            margin: '2px 0 8px',
                            display: 'flex',
                            alignItems: 'center',
                            gap: 3,
                            whiteSpace: 'nowrap',
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                          }}>
                            <MapPin size={10} color="#FF6A39" style={{ flexShrink: 0 }} />
                            <span>{profile.city || 'Nearby'}</span>
                          </p>

                          {/* Modern Compact Minimal Action Buttons */}
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                            {/* Pass Button (Minimal Frosted Circular Icon) */}
                            <button
                              type="button"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleSkipLike(profile.id);
                              }}
                              disabled={isMatching}
                              title="Pass"
                              style={{
                                width: 32,
                                height: 32,
                                borderRadius: '50%',
                                background: 'rgba(28, 25, 23, 0.06)',
                                border: '1px solid rgba(28, 25, 23, 0.08)',
                                color: '#57534E',
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                flexShrink: 0,
                                cursor: isMatching ? 'default' : 'pointer',
                                boxShadow: '0 1px 4px rgba(0,0,0,0.04)',
                                transition: 'transform var(--motion-fast) var(--ease-out), background-color var(--motion-fast) var(--ease-out), color var(--motion-fast) var(--ease-out)',
                              }}
                              className="cupid-press"
                            >
                              <X size={15} strokeWidth={2.5} />
                            </button>

                            {/* Match Back Button (Clean Premium Cupid Gradient Pill) */}
                            <button
                              type="button"
                              className="cupid-press"
                              onClick={(e) => {
                                e.stopPropagation();
                                handleLikeBack(profile);
                              }}
                              disabled={isMatching}
                              style={{
                                flex: 1,
                                height: 32,
                                borderRadius: 16,
                                background: 'linear-gradient(135deg, #FF5A36 0%, #FF7A50 100%)',
                                border: 'none',
                                color: '#FFFFFF',
                                fontSize: 11.5,
                                fontWeight: 800,
                                display: 'flex',
                                alignItems: 'center',
                                justifyContent: 'center',
                                gap: 4,
                                cursor: isMatching ? 'default' : 'pointer',
                                boxShadow: '0 3px 12px rgba(255, 90, 54, 0.35)',
                                transition: 'transform var(--motion-fast) var(--ease-out)',
                                letterSpacing: '-0.01em',
                                padding: '0 8px',
                              }}
                            >
                              <Heart size={12} fill="#FFFFFF" color="#FFFFFF" className={isMatching ? 'cupid-icon-pop' : ''} />
                              <span>Match Back</span>
                            </button>
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      </ScreenScroll>

      {/* Celebratory Mutual Match Modal */}
      <MatchModal
        isOpen={showMatchModal}
        onClose={() => setShowMatchModal(false)}
        matchedProfile={matchedProfile}
        currentUserProfile={myProfile}
        matchId={matchId}
      />

      {/* Persistent GPU-accelerated Slide-Over Chat Sheet */}
      {activeChatMatch && (
        <ChatView
          key={activeChatMatch.id}
          matchId={activeChatMatch.id}
          initialMyId={myId}
          initialMyName={myProfile?.full_name}
          initialOtherUser={activeChatMatch.other}
          initialMessages={activeChatMatch.prefetchedMessages}
          initialHasZeroMessages={!activeChatMatch.latestMessage}
          initialOnlineIds={onlineUsers}
          isOverlay={true}
          forceClosing={isClosingChat}
          onClose={() => closeChatOverlay(false)}
          onMatchRemoved={handleChatMatchRemoved}
          onMessageActivity={handleChatMessageActivity}
        />
      )}
    </AppShell>
  );
}
