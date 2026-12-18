'use client';
import { useEffect, useState, useRef, useCallback, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import { supabase, isPlanExpired as checkPlanExpired, invalidateUserDataCaches } from '@/lib/supabase';
import SmoothImage, { isImageDecoded, preloadDecodedImage } from '@/components/SmoothImage';
import { ArrowLeft, Send, MapPin, MoreVertical, ShieldAlert, UserX, Reply, Smile, Lock } from 'lucide-react';
import toast from 'react-hot-toast';

const STICKERS = [
  { url: '/stickers/1.gif', label: 'Wave' },
  { url: '/stickers/2.gif', label: 'Love' },
  { url: '/stickers/3.gif', label: 'Kiss' },
  { url: '/stickers/4.gif', label: 'Smile' },
  { url: '/stickers/5.gif', label: 'Cry' },
  { url: '/stickers/6.gif', label: 'Angry' },
  { url: '/stickers/7.gif', label: 'Blush' },
  { url: '/stickers/8.gif', label: 'Dance' },
  { url: '/stickers/9.gif', label: 'Heart' },
  { url: '/stickers/10.gif', label: 'Kisses' },
  { url: '/stickers/11.gif', label: 'Party' }
];

function parseMessageContent(content: string) {
  if (content && content.startsWith('{"replyTo":')) {
    try {
      const parsed = JSON.parse(content);
      return {
        isReply: true,
        replyTo: parsed.replyTo,
        text: parsed.text
      };
    } catch { }
  }
  return {
    isReply: false,
    replyTo: null,
    text: content
  };
}

function isStickerMsg(text: string) {
  return Boolean(text && text.startsWith('sticker:'));
}

/* ─── Premium tick component (WhatsApp / Dating app style) ─── */
function MessageTicks({ isTemp, isRead }: { isTemp: boolean; isRead: boolean }) {
  const tickColor = isTemp ? 'rgba(255, 90, 54, 0.35)' : isRead ? '#FF5A36' : '#8E8E93';
  return (
    <svg width="15" height="10" viewBox="0 0 18 11" fill="none"
      style={{ display: 'inline-block', verticalAlign: 'middle', marginLeft: 3, flexShrink: 0 }}>
      <path d="M1 5.5L4.5 9L10 2"
        stroke={tickColor} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"
        style={{ transition: 'stroke 0.25s ease' }} />
      {!isTemp && (
        <path d="M6 5.5L9.5 9L15 2"
          stroke={tickColor} strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round"
          style={{ transition: 'stroke 0.25s ease' }} />
      )}
    </svg>
  );
}

export interface ChatViewProps {
  matchId: string;
  initialMyId?: string;
  initialMyName?: string;
  initialOtherUser?: any;
  initialMessages?: any[];
  initialHasZeroMessages?: boolean;
  initialOnlineIds?: string[];
  isOverlay?: boolean;
  forceClosing?: boolean;
  onClose?: () => void;
  onMatchRemoved?: (matchId: string) => void;
  onMessageActivity?: (matchId: string, latestMsg: any) => void;
}

export default function ChatView({
  matchId,
  initialMyId,
  initialMyName,
  initialOtherUser,
  initialMessages,
  initialHasZeroMessages = false,
  initialOnlineIds,
  isOverlay = false,
  forceClosing = false,
  onClose,
  onMatchRemoved,
  onMessageActivity,
}: ChatViewProps) {
  const router = useRouter();

  // Synchronous initial state hydration — zero intermediate skeleton/jump frames
  const [messages, setMessages] = useState<any[]>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = sessionStorage.getItem(`cupid_chat_msgs_${matchId}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed) && parsed.length > 0) {
            // Merge any newer prefetched messages missing from cache
            if (initialMessages && initialMessages.length > 0) {
              const seen = new Set(parsed.map((m: any) => m.id));
              const extras = initialMessages.filter((m: any) => !seen.has(m.id));
              return extras.length > 0 ? [...parsed, ...extras] : parsed;
            }
            return parsed;
          }
        }
      } catch { }
    }
    return initialMessages && initialMessages.length > 0 ? initialMessages : [];
  });

  const [loading, setLoading] = useState<boolean>(() => {
    if (typeof window !== 'undefined') {
      try {
        const raw = sessionStorage.getItem(`cupid_chat_msgs_${matchId}`);
        if (raw) {
          const parsed = JSON.parse(raw);
          if (Array.isArray(parsed)) return false;
        }
      } catch { }
    }
    if (initialMessages && initialMessages.length > 0) return false;
    if (initialHasZeroMessages) return false;
    return true;
  });

  const [myId, setMyId] = useState<string>(() => {
    if (initialMyId) return initialMyId;
    if (typeof window !== 'undefined') {
      try {
        const nav = sessionStorage.getItem('cupid_nav_profile');
        if (nav) {
          const p = JSON.parse(nav);
          if (p?.id) return p.id;
        }
        const m = sessionStorage.getItem('cupid_matches_data');
        if (m) {
          const pm = JSON.parse(m);
          if (pm?.myId) return pm.myId;
        }
      } catch { }
    }
    return '';
  });

  const [myName, setMyName] = useState<string>(() => {
    if (initialMyName) return initialMyName;
    if (typeof window !== 'undefined') {
      try {
        const nav = sessionStorage.getItem('cupid_nav_profile');
        if (nav) {
          const p = JSON.parse(nav);
          if (p?.full_name) return p.full_name;
        }
      } catch { }
    }
    return 'Someone';
  });

  const [otherUser, setOtherUser] = useState<any>(() => {
    if (initialOtherUser) return initialOtherUser;
    if (typeof window !== 'undefined') {
      try {
        const m = sessionStorage.getItem('cupid_matches_data');
        if (m) {
          const pm = JSON.parse(m);
          const found = pm?.matches?.find((item: any) => item.id === matchId);
          if (found?.other) return found.other;
        }
      } catch { }
    }
    return null;
  });

  const [newMsg, setNewMsg] = useState('');
  const [isPlanExpired, setIsPlanExpired] = useState(false);
  const [internalClosing, setInternalClosing] = useState(false);
  const [entered, setEntered] = useState<boolean>(() => !isOverlay);
  const [sending, setSending] = useState(false);
  const [standaloneOtherOnline, setStandaloneOtherOnline] = useState(false);
  const [showMenu, setShowMenu] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [isInputScrollable, setIsInputScrollable] = useState(false);
  const [showStickerPicker, setShowStickerPicker] = useState(false);
  const [replyingTo, setReplyingTo] = useState<any | null>(null);

  const otherUserRef = useRef<any>(otherUser);
  const onlineIdsRef = useRef<Set<string>>(new Set());
  const msgAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const isNearBottomRef = useRef<boolean>(true);
  const didInitialScrollRef = useRef<boolean>(!loading);
  const messagesCountRef = useRef<number>(messages.length);
  const isClosingRef = useRef<boolean>(false);

  // Direct-DOM swipe-to-reply refs (0 React re-renders during horizontal drag)
  const swipeStateRef = useRef<{
    rowEl: HTMLDivElement | null;
    iconEl: HTMLDivElement | null;
    startX: number;
    startY: number;
    swiping: boolean;
    offset: number;
  }>({ rowEl: null, iconEl: null, startX: 0, startY: 0, swiping: false, offset: 0 });

  const isClosing = internalClosing || forceClosing;

  useEffect(() => {
    messagesCountRef.current = messages.length;
  }, [messages.length]);

  useEffect(() => {
    isClosingRef.current = isClosing;
  }, [isClosing]);

  useEffect(() => {
    otherUserRef.current = otherUser;
    if (otherUser?.id && !isOverlay) {
      setStandaloneOtherOnline(onlineIdsRef.current.has(otherUser.id));
    }
  }, [otherUser, isOverlay]);

  // Smooth native-feeling slide-in on next composited frame when mounted as overlay
  useEffect(() => {
    if (!isOverlay) {
      setEntered(true);
      return;
    }
    let raf1 = 0;
    let raf2 = 0;
    raf1 = requestAnimationFrame(() => {
      raf2 = requestAnimationFrame(() => {
        setEntered(true);
      });
    });
    return () => {
      cancelAnimationFrame(raf1);
      cancelAnimationFrame(raf2);
    };
  }, [isOverlay]);

  // Pre-decode wallpaper image off-thread so slow connections fade smoothly with zero scanline tearing
  const [chatBgReady, setChatBgReady] = useState<boolean>(() => isImageDecoded('/chat-bg.png'));
  useEffect(() => {
    let active = true;
    preloadDecodedImage('/chat-bg.png').then(() => {
      if (active) setChatBgReady(true);
    });
    return () => {
      active = false;
    };
  }, []);

  // Track currently active chat so push/toast notifications stay suppressed while open
  useEffect(() => {
    if (typeof window !== 'undefined') {
      (window as any).__activeChatMatchId = matchId;
      try {
        (window as any).CupidNativeBridge?.setActiveChatUrl?.('/chat/' + matchId);
      } catch { }
    }
    return () => {
      if (typeof window !== 'undefined') {
        if ((window as any).__activeChatMatchId === matchId) {
          (window as any).__activeChatMatchId = null;
        }
        try {
          (window as any).CupidNativeBridge?.setActiveChatUrl?.(null);
        } catch { }
      }
    };
  }, [matchId]);

  /* scrollToBottom — with flex-direction: column-reverse, scrollTop = 0 IS the bottom! */
  const scrollToBottom = useCallback((instant = false) => {
    const el = msgAreaRef.current;
    if (!el) return;
    if (instant || Math.abs(el.scrollTop) < 400) {
      el.scrollTop = 0;
    }
  }, []);

  /* ── Unmatch / Report handlers ── */
  const handleUnmatch = async () => {
    if (!otherUser) return;
    if (!window.confirm(`Unmatch with ${otherUser.full_name}?`)) return;
    try {
      const res = await fetch('/api/unmatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId, myId, otherId: otherUser.id })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success('Unmatched.');
      if (onMatchRemoved) onMatchRemoved(matchId);
      if (isOverlay && onClose) onClose();
      else router.push('/matches');
    } catch (err: any) {
      toast.error('Failed: ' + err.message);
    }
  };

  const handleReportSubmit = async () => {
    if (!reportReason || !otherUser) return;
    try {
      const { error } = await supabase.from('reports').insert({
        reporter_id: myId,
        reported_id: otherUser.id,
        reason: reportReason,
        details: reportDetails
      });
      if (error) throw error;
      const res = await fetch('/api/unmatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId, myId, otherId: otherUser.id })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success('Reported.');
      setShowReportModal(false);
      if (onMatchRemoved) onMatchRemoved(matchId);
      if (isOverlay && onClose) onClose();
      else router.push('/matches');
    } catch (err: any) {
      toast.error('Failed: ' + err.message);
    }
  };

  /* ── Init: fetch full messages & verify user profile in parallel without auth waterfall when myId is known ── */
  useEffect(() => {
    let cancelled = false;

    const runInitFetch = async (attempt: number): Promise<void> => {
      try {
        let userId = initialMyId || myId;

        if (!userId) {
          const { data: { session } } = await supabase.auth.getSession();
          let user = session?.user;
          if (!user) {
            const { data: { user: u } } = await supabase.auth.getUser();
            user = u ?? undefined;
          }
          if (!user) {
            if (!cancelled) router.replace('/login');
            return;
          }
          userId = user.id;
          if (!cancelled) setMyId(userId);
        }

        const [meRes, msgsRes] = await Promise.all([
          supabase.from('profiles').select('id,full_name,status,expires_at,gender').eq('id', userId).single(),
          supabase.from('messages').select('*').eq('match_id', matchId).order('created_at', { ascending: true }),
        ]);

        if (cancelled) return;

        if (meRes.error && !meRes.data) {
          throw meRes.error;
        }
        if (msgsRes.error && !msgsRes.data) {
          throw msgsRes.error;
        }

        const me = meRes.data;
        if (!me) {
          router.replace('/signup');
          return;
        }
        setMyName(me.full_name || 'Someone');

        if (checkPlanExpired(me)) {
          invalidateUserDataCaches();
          setIsPlanExpired(true);
          toast.error('Your membership has expired! Renew your plan to view messages and chat.');
          router.replace('/payment');
          return;
        }

        if (me.status !== 'approved') {
          invalidateUserDataCaches();
          router.replace('/pending');
          return;
        }

        const freshMsgs = msgsRes.data || [];
        // Preserve any optimistic temp messages not yet committed
        setMessages(prev => {
          const pendingTemps = prev.filter(m => typeof m.id === 'string' && m.id.startsWith('temp-'));
          if (pendingTemps.length === 0) return freshMsgs;
          const extraTemps = pendingTemps.filter(t => !freshMsgs.some((f: any) => f.sender_id === t.sender_id && f.content === t.content));
          return [...freshMsgs, ...extraTemps];
        });
        setLoading(false);
        try {
          sessionStorage.setItem(`cupid_chat_msgs_${matchId}`, JSON.stringify(freshMsgs.slice(-120)));
        } catch { }

        if (!didInitialScrollRef.current || isNearBottomRef.current) {
          const el = msgAreaRef.current;
          if (el) el.scrollTop = 0;
          didInitialScrollRef.current = true;
          isNearBottomRef.current = true;
        }

        if (!otherUserRef.current) {
          const matchRes = await supabase.from('matches').select('*').eq('id', matchId).single();
          if (cancelled) return;
          if (matchRes.data) {
            const otherId = matchRes.data.user1_id === userId ? matchRes.data.user2_id : matchRes.data.user1_id;
            const { data: profile } = await supabase.from('profiles').select('id,full_name,photos,city,occupation').eq('id', otherId).single();
            if (!cancelled && profile) {
              setOtherUser(profile);
              otherUserRef.current = profile;
            }
          }
        }

        // Mark unread messages from partner as read (non-blocking)
        supabase.from('messages').update({ read: true }).eq('match_id', matchId).neq('sender_id', userId).eq('read', false).then();
      } catch (err: any) {
        if (cancelled || isClosingRef.current) return;
        if (attempt === 0) {
          await new Promise(resolve => setTimeout(resolve, 450));
          if (!cancelled && !isClosingRef.current) {
            return runInitFetch(1);
          }
          return;
        }
        console.error('Chat init error:', err);
        if (messagesCountRef.current === 0) {
          toast.error('Failed to load chat.', { id: 'chat-load-error' });
        }
        setLoading(false);
      }
    };

    runInitFetch(0);
    return () => {
      cancelled = true;
    };
  }, [matchId, initialMyId, router]); // eslint-disable-line react-hooks/exhaustive-deps

  /* ── Real-time messages subscription ── */
  useEffect(() => {
    if (!myId) return;

    const msgChannel = supabase.channel(`chat_messages:${matchId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `match_id=eq.${matchId}` }, (payload) => {
        setMessages(prev => {
          const exists = prev.some(
            m => m.id === payload.new.id ||
              (m.sender_id === payload.new.sender_id && m.content === payload.new.content && typeof m.id === 'string' && m.id.startsWith('temp-'))
          );

          let updated = exists
            ? prev.map(m =>
              (m.sender_id === payload.new.sender_id && m.content === payload.new.content && typeof m.id === 'string' && m.id.startsWith('temp-'))
                ? { ...payload.new, clientKey: (m as any).clientKey || m.id }
                : m
            )
            : [...prev, payload.new];

          if (payload.new.sender_id !== myId) {
            updated = updated.map(m =>
              m.sender_id === myId ? { ...m, read: true } : m
            );
            // Persist read state immediately while user is actively viewing chat
            supabase.from('messages').update({ read: true }).eq('id', payload.new.id).then();
          }
          return updated;
        });
        if (onMessageActivity) onMessageActivity(matchId, payload.new);
        setTimeout(() => scrollToBottom(true), 20);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `match_id=eq.${matchId}` }, (payload) => {
        setMessages(prev => prev.map(m => m.id === payload.new.id ? { ...m, read: payload.new.read } : m));
      })
      .subscribe();

    const matchChannel = supabase.channel(`chat_match:${matchId}`)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'matches', filter: `id=eq.${matchId}` }, () => {
        toast.error('Connection no longer active.');
        if (onMatchRemoved) onMatchRemoved(matchId);
        if (isOverlay && onClose) onClose();
        else router.push('/matches');
      })
      .subscribe();

    return () => {
      supabase.removeChannel(msgChannel);
      supabase.removeChannel(matchChannel);
    };
  }, [matchId, scrollToBottom, router, myId, isOverlay, onClose, onMatchRemoved, onMessageActivity]);

  /* ── Online presence (only needed in standalone mode — overlay inherits live presence from MatchesPage) ── */
  useEffect(() => {
    if (isOverlay) return;
    let presenceChannel: any;
    let active = true;
    const setup = async () => {
      const session = (await supabase.auth.getSession()).data.session;
      const user = session?.user;
      if (!user || !active) return;
      presenceChannel = supabase.channel('online-users', { config: { presence: { key: user.id } } });
      presenceChannel.on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.presenceState();
        onlineIdsRef.current = new Set(Object.keys(state || {}));
        const partnerId = otherUserRef.current?.id;
        if (partnerId) {
          setStandaloneOtherOnline(onlineIdsRef.current.has(partnerId));
        }
      });
      presenceChannel.subscribe(async (s: string) => {
        if (s === 'SUBSCRIBED') await presenceChannel.track({ online_at: new Date().toISOString() });
      });
    };
    setup();
    return () => {
      active = false;
      if (presenceChannel) supabase.removeChannel(presenceChannel);
    };
  }, [isOverlay]);

  /* ── Prevent Android WebView SwipeRefreshLayout from hijacking chat scroll WITHOUT visible jump ── */
  useEffect(() => {
    if (typeof window === 'undefined') return;
    if (!isOverlay) {
      const timer = setTimeout(() => {
        if (window.scrollY < 10) window.scrollTo(0, 40);
      }, 20);
      return () => {
        clearTimeout(timer);
        window.scrollTo(0, 0);
      };
    }
    // In overlay mode: only adjust window.scrollY AFTER slide-in finishes covering the entire screen (zero background shift visible)
    const timer = setTimeout(() => {
      if (window.scrollY < 10) {
        window.scrollTo(0, 24);
      }
    }, 260);
    return () => clearTimeout(timer);
  }, [isOverlay]);

  /* ── Smooth bottom pinning on keyboard open / reply bar / viewport resize ── */
  useEffect(() => {
    if (typeof window === 'undefined') return;
    const container = document.getElementById('chat-container');
    const msgEl = msgAreaRef.current;
    if (!container || !msgEl) return;

    let rafId: number | null = null;
    const syncViewportAndPin = () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      rafId = requestAnimationFrame(() => {
        const vv = window.visualViewport;
        if (vv && (Math.abs(vv.height - window.innerHeight) > 12 || vv.offsetTop > 0)) {
          container.style.height = `${vv.height}px`;
          container.style.top = `${vv.offsetTop}px`;
        } else {
          container.style.height = '';
          container.style.top = '';
        }
        if (isNearBottomRef.current) {
          msgEl.scrollTop = 0;
        }
      });
    };

    let ro: ResizeObserver | null = null;
    if (typeof ResizeObserver !== 'undefined') {
      ro = new ResizeObserver(() => {
        if (isNearBottomRef.current && msgAreaRef.current) {
          msgAreaRef.current.scrollTop = 0;
        }
      });
      ro.observe(msgEl);
    }

    window.visualViewport?.addEventListener('resize', syncViewportAndPin, { passive: true });
    window.visualViewport?.addEventListener('scroll', syncViewportAndPin, { passive: true });
    window.addEventListener('resize', syncViewportAndPin, { passive: true });
    return () => {
      if (rafId !== null) cancelAnimationFrame(rafId);
      ro?.disconnect();
      window.visualViewport?.removeEventListener('resize', syncViewportAndPin);
      window.visualViewport?.removeEventListener('scroll', syncViewportAndPin);
      window.removeEventListener('resize', syncViewportAndPin);
    };
  }, []);

  /* ── Keep cached messages synced & scroll on new messages ── */
  useEffect(() => {
    if (!loading) {
      try {
        sessionStorage.setItem(`cupid_chat_msgs_${matchId}`, JSON.stringify(messages.slice(-120)));
      } catch { }
      if (!didInitialScrollRef.current && messages.length > 0) {
        didInitialScrollRef.current = true;
        scrollToBottom(true);
      } else {
        scrollToBottom(messages.length <= 1);
      }
    }
  }, [messages, loading, matchId, scrollToBottom]);

  /* ── Smooth textarea auto-resize without line-jump stutter ── */
  const handleMsgChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    const el = e.target;
    setNewMsg(el.value);
    el.style.height = 'auto';
    const nextH = Math.min(96, Math.max(42, el.scrollHeight));
    el.style.height = `${nextH}px`;
    const shouldScroll = el.scrollHeight > 96;
    if (shouldScroll !== isInputScrollable) {
      setIsInputScrollable(shouldScroll);
    }
  };

  /* ── Send sticker ── */
  const sendSticker = async (stickerUrl: string) => {
    if (isPlanExpired) {
      toast.error('Your membership has expired! Renew your plan to send messages.');
      router.push('/payment');
      return;
    }
    if (sending) return;
    setSending(true);

    const content = `sticker:${stickerUrl}`;
    const tempId = `temp-${Date.now()}`;
    const tempMsg = { id: tempId, clientKey: tempId, match_id: matchId, sender_id: myId, content, read: false, created_at: new Date().toISOString() };
    setMessages(prev => [...prev, tempMsg]);
    if (onMessageActivity) onMessageActivity(matchId, tempMsg);
    setTimeout(() => scrollToBottom(true), 20);

    try {
      const { data: insertedMsg, error: insertError } = await supabase
        .from('messages')
        .insert({ match_id: matchId, sender_id: myId, content, read: false })
        .select().single();
      if (insertError) throw insertError;
      setMessages(prev => prev.map(m => m.id === tempId ? { ...insertedMsg, clientKey: tempId } : m));
      if (onMessageActivity) onMessageActivity(matchId, insertedMsg);

      const targetRecipientId = otherUserRef.current?.id || otherUser?.id;
      if (targetRecipientId) {
        fetch('/api/push-notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ recipientId: targetRecipientId, senderId: myId, type: 'message', senderName: myName, content: 'Sent you a sticker', url: `/chat/${matchId}` })
        }).catch(() => { });
      }
    } catch {
      toast.error('Failed to send sticker.');
      setMessages(prev => prev.filter(m => m.id !== tempId));
    } finally {
      setSending(false);
    }
  };

  /* ── Send message ── */
  const sendMessage = async () => {
    if (isPlanExpired) {
      toast.error('Your membership has expired! Renew your plan to send messages.');
      router.push('/payment');
      return;
    }
    const content = newMsg.trim();
    if (!content || sending) return;
    if (content.length > 2000) {
      toast.error('Message too long (max 2000 chars).');
      return;
    }
    setSending(true);
    setNewMsg('');
    setIsInputScrollable(false);
    if (inputRef.current) {
      inputRef.current.style.height = '42px';
    }

    const parsedParent = replyingTo ? parseMessageContent(replyingTo.content) : null;
    const parentText = replyingTo ? (isStickerMsg(parsedParent!.text) ? 'Sticker' : parsedParent!.text) : '';
    const tempId = `temp-${Date.now()}`;

    let localContent = content;
    if (replyingTo) {
      localContent = JSON.stringify({
        replyTo: {
          id: replyingTo.id,
          senderName: replyingTo.sender_id === myId ? 'You' : (otherUser?.full_name || 'Someone'),
          content: parentText
        },
        text: content
      });
    }

    const tempMsg = { id: tempId, clientKey: tempId, match_id: matchId, sender_id: myId, content: localContent, read: false, created_at: new Date().toISOString() };
    setMessages(prev => [...prev, tempMsg]);
    if (onMessageActivity) onMessageActivity(matchId, tempMsg);
    setReplyingTo(null);
    setTimeout(() => scrollToBottom(true), 20);

    try {
      const { data: insertedMsg, error: insertError } = await supabase
        .from('messages')
        .insert({ match_id: matchId, sender_id: myId, content: localContent, read: false })
        .select().single();
      if (insertError) throw insertError;
      setMessages(prev => prev.map(m => m.id === tempId ? { ...insertedMsg, clientKey: tempId } : m));
      if (onMessageActivity) onMessageActivity(matchId, insertedMsg);

      const targetRecipientId = otherUserRef.current?.id || otherUser?.id;
      if (targetRecipientId) {
        fetch('/api/push-notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ recipientId: targetRecipientId, senderId: myId, type: 'message', senderName: myName, content, url: `/chat/${matchId}` })
        }).catch(() => { });
      }
    } catch {
      toast.error('Failed to send.');
      setMessages(prev => prev.filter(m => m.id !== tempId));
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendMessage();
    }
  };

  const handleBackToMatches = useCallback(() => {
    if (isClosing) return;
    if (inputRef.current && document.activeElement === inputRef.current) {
      inputRef.current.blur();
    }
    if (isOverlay && onClose) {
      onClose();
      return;
    }
    setInternalClosing(true);
    setTimeout(() => {
      if (typeof window !== 'undefined' && window.history.length > 1 && sessionStorage.getItem('cupid_matches_data')) {
        router.back();
      } else {
        router.replace('/matches');
      }
    }, 250);
  }, [isClosing, isOverlay, onClose, router]);

  const fmt = (ts: string) => new Date(ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const isOnline = isOverlay
    ? Boolean(otherUser?.id && initialOnlineIds?.includes(otherUser.id))
    : standaloneOtherOnline;

  // Memoize rendered message list; horizontal swipe updates DOM directly with zero re-renders
  const renderedMessages = useMemo(() => {
    return messages.map((msg, i) => {
      const isMe = msg.sender_id === myId;
      const isTemp = typeof msg.id === 'string' && msg.id.startsWith('temp-');
      const prevMsg = messages[i - 1];
      const grouped = prevMsg && prevMsg.sender_id === msg.sender_id &&
        (new Date(msg.created_at).getTime() - new Date(prevMsg.created_at).getTime()) < 60000;

      const parsed = parseMessageContent(msg.content);
      const isSticker = isStickerMsg(parsed.text);
      const stickerUrl = isSticker ? parsed.text.replace('sticker:', '') : '';

      return (
        <div
          key={(msg as any).clientKey || msg.id}
          id={`msg-${msg.id}`}
          className={isTemp ? 'msg-bubble-new' : undefined}
          style={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: isMe ? 'flex-end' : 'flex-start',
            alignSelf: isMe ? 'flex-end' : 'flex-start',
            maxWidth: '80%',
            minWidth: 0,
            marginTop: grouped ? 2 : 10,
            position: 'relative',
            transition: 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
            touchAction: 'pan-y'
          }}
          onTouchStart={(e) => {
            const rowEl = e.currentTarget as HTMLDivElement;
            const iconEl = rowEl.querySelector('.swipe-reply-icon') as HTMLDivElement | null;
            swipeStateRef.current = {
              rowEl,
              iconEl,
              startX: e.touches[0].clientX,
              startY: e.touches[0].clientY,
              swiping: false,
              offset: 0
            };
          }}
          onTouchMove={(e) => {
            const st = swipeStateRef.current;
            if (!st.rowEl) return;
            const deltaX = e.touches[0].clientX - st.startX;
            const deltaY = e.touches[0].clientY - st.startY;

            if (!st.swiping) {
              if (Math.abs(deltaY) > 8 && Math.abs(deltaY) >= Math.abs(deltaX)) return;
              if (deltaX > 22 && Math.abs(deltaX) > Math.abs(deltaY) * 1.6) {
                st.swiping = true;
                st.rowEl.style.transition = 'none';
              }
            }

            if (st.swiping && deltaX > 0) {
              const clamped = Math.min(deltaX, 75);
              st.offset = clamped;
              st.rowEl.style.transform = `translate3d(${clamped}px, 0, 0)`;
              if (st.iconEl) {
                st.iconEl.style.opacity = clamped > 15 ? String(Math.min(1, clamped / 50)) : '0';
              }
            }
          }}
          onTouchEnd={() => {
            const st = swipeStateRef.current;
            if (st.rowEl) {
              st.rowEl.style.transition = 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)';
              st.rowEl.style.transform = 'translate3d(0, 0, 0)';
            }
            if (st.iconEl) {
              st.iconEl.style.opacity = '0';
            }
            if (st.swiping && st.offset > 50) {
              setReplyingTo(msg);
            }
            swipeStateRef.current = { rowEl: null, iconEl: null, startX: 0, startY: 0, swiping: false, offset: 0 };
          }}
          onTouchCancel={() => {
            const st = swipeStateRef.current;
            if (st.rowEl) {
              st.rowEl.style.transition = 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)';
              st.rowEl.style.transform = 'translate3d(0, 0, 0)';
            }
            if (st.iconEl) {
              st.iconEl.style.opacity = '0';
            }
            swipeStateRef.current = { rowEl: null, iconEl: null, startX: 0, startY: 0, swiping: false, offset: 0 };
          }}
        >
          {/* Swipe to reply helper icon (direct opacity update via DOM ref) */}
          <div
            className="swipe-reply-icon"
            style={{
              position: 'absolute',
              left: -35,
              top: '50%',
              transform: 'translateY(-50%)',
              opacity: 0,
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              color: '#FF5A36',
              pointerEvents: 'none',
            }}
          >
            <Reply size={16} />
          </div>

          <div style={{
            padding: isSticker ? '0px' : '9.5px 14.5px',
            fontSize: 15,
            lineHeight: 1.45,
            maxWidth: '100%',
            minWidth: 0,
            overflow: 'hidden',
            borderRadius: isMe
              ? (grouped ? '18px 6px 6px 18px' : '20px 20px 6px 20px')
              : (grouped ? '6px 18px 18px 6px' : '20px 20px 20px 6px'),
            background: isSticker
              ? 'transparent'
              : isMe
                ? '#FF5A36'
                : '#FFFFFF',
            color: isMe ? '#FFFFFF' : '#111827',
            boxShadow: isSticker
              ? 'none'
              : isMe
                ? '0 2px 10px rgba(255, 90, 54, 0.22)'
                : '0 1px 3px rgba(0, 0, 0, 0.05), 0 1px 2px rgba(0, 0, 0, 0.03)',
            border: 'none',
            overflowWrap: 'anywhere',
            wordBreak: 'break-word',
            opacity: isTemp ? 0.78 : 1,
            transition: 'opacity 0.15s',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            fontWeight: 600,
            letterSpacing: '-0.01em'
          }}>
            {/* Reply Quote Block inside bubble */}
            {parsed.isReply && parsed.replyTo && (
              <div
                onClick={() => {
                  const el = document.getElementById(`msg-${parsed.replyTo.id}`);
                  if (el) {
                    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                    const originalBg = el.style.backgroundColor;
                    el.style.backgroundColor = 'rgba(255, 90, 54, 0.25)';
                    setTimeout(() => {
                      el.style.backgroundColor = originalBg;
                    }, 800);
                  }
                }}
                style={{
                  background: isMe ? 'rgba(0,0,0,0.14)' : '#F4F4F5',
                  borderLeft: `3px solid ${isMe ? '#FFFFFF' : '#FF5A36'}`,
                  borderRadius: 8,
                  padding: '6px 10px',
                  fontSize: 11,
                  color: isMe ? '#F4F4F5' : '#4B5563',
                  cursor: 'pointer',
                  marginBottom: 4,
                  maxWidth: '100%',
                  minWidth: 0,
                  overflow: 'hidden',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 2
                }}
              >
                <span style={{ fontWeight: 800, fontSize: 10.5, color: isMe ? '#FFF2EB' : '#FF5A36', overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '100%' }}>
                  {parsed.replyTo.senderName}
                </span>
                <span style={{
                  display: '-webkit-box',
                  WebkitLineClamp: 2,
                  WebkitBoxOrient: 'vertical',
                  overflow: 'hidden',
                  textOverflow: 'ellipsis',
                  overflowWrap: 'anywhere',
                  wordBreak: 'break-word',
                  maxWidth: '100%',
                  fontSize: 11.5,
                  fontWeight: 600,
                  lineHeight: 1.35
                }}>
                  {parsed.replyTo.content}
                </span>
              </div>
            )}

            {/* Sticker or Message Text */}
            {isSticker ? (
              <img
                src={stickerUrl}
                alt="sticker"
                style={{ width: 100, height: 100, objectFit: 'contain', display: 'block' }}
              />
            ) : (
              <span style={{ overflowWrap: 'anywhere', wordBreak: 'break-word', maxWidth: '100%' }}>
                {parsed.text}
              </span>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 3, paddingInline: 2 }}>
            <span style={{ fontSize: 10.5, color: '#8E8E93', fontWeight: 600 }}>{fmt(msg.created_at)}</span>
            {isMe && <MessageTicks isTemp={isTemp} isRead={!!msg.read} />}
          </div>
        </div>
      );
    });
  }, [messages, myId]);

  if (isPlanExpired) {
    return (
      <div style={{ position: 'fixed', inset: 0, zIndex: 1000001, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', background: '#FAF9F6', padding: 24, textAlign: 'center' }}>
        <div style={{ width: 68, height: 68, borderRadius: 22, background: '#FEE2E2', color: '#DC2626', display: 'flex', alignItems: 'center', justifyContent: 'center', marginBottom: 18, boxShadow: '0 4px 16px rgba(220,38,38,0.15)' }}>
          <Lock size={32} />
        </div>
        <h2 style={{ fontSize: 22, fontWeight: 800, color: '#111827', margin: '0 0 8px', fontFamily: 'Georgia, serif' }}>
          Membership Expired
        </h2>
        <p style={{ fontSize: 14, color: '#6B7280', margin: '0 0 24px', maxWidth: 320, lineHeight: 1.5 }}>
          You have incoming messages! Renew your Cupid membership to unlock your conversation and reply.
        </p>
        <button
          onClick={() => router.push('/payment')}
          style={{ background: 'linear-gradient(135deg, #FF7E53, #FF5A26)', color: 'white', border: 'none', borderRadius: 14, padding: '14px 32px', fontSize: 14, fontWeight: 800, cursor: 'pointer', boxShadow: '0 4px 14px rgba(255,90,38,0.3)' }}
        >
          Renew Plan to Chat
        </button>
      </div>
    );
  }

  const containerTransform = isClosing
    ? (isOverlay ? 'translate3d(100%, 0, 0)' : 'translate3d(24px, 0, 0)')
    : entered
      ? 'translate3d(0, 0, 0)'
      : 'translate3d(28px, 0, 0)';

  return (
    <>
      <style>{`
        @keyframes msgIn {
          from { opacity: 0; transform: translate3d(0, 8px, 0); }
          to   { opacity: 1; transform: translate3d(0, 0, 0); }
        }
        .msg-bubble-new { animation: msgIn 200ms cubic-bezier(0.22, 1, 0.36, 1) both; }
        #chat-msgs {
          overflow-y: auto !important;
          overflow-x: hidden !important;
          -webkit-overflow-scrolling: touch !important;
          overscroll-behavior: contain;
          touch-action: pan-y;
          min-height: 0;
          will-change: scroll-position;
        }
        #chat-msgs::-webkit-scrollbar { display: none; }
        #chat-container {
          position: fixed;
          inset: 0;
          z-index: 1000001;
          width: 100%;
          height: 100%;
          display: flex;
          flex-direction: column;
          font-family: 'Plus Jakarta Sans', -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
          background-color: #F8F5F1;
          overflow: hidden;
          overscroll-behavior: none;
          box-shadow: -8px 0 32px rgba(0, 0, 0, 0.12);
          transition: ${isClosing
          ? 'transform 250ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms cubic-bezier(0.22, 1, 0.36, 1)'
          : 'transform 250ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms cubic-bezier(0.22, 1, 0.36, 1)'};
          will-change: ${(entered && !isClosing) ? 'auto' : 'transform, opacity'};
          backface-visibility: hidden;
          -webkit-backface-visibility: hidden;
        }
        .send-btn { transition: background 0.18s, box-shadow 0.18s, transform 0.1s; }
        .send-btn:active { transform: scale(0.92); }
        #chat-input:focus { outline: none; }
      `}</style>

      {/* Runway behind standalone chat route so SwipeRefreshLayout stays disabled */}
      {!isOverlay && (
        <div style={{ height: 'calc(100vh + 100px)', width: '1px', pointerEvents: 'none', opacity: 0 }} aria-hidden="true" />
      )}

      <div
        id="chat-container"
        style={{
          transform: containerTransform,
          opacity: isClosing ? 0 : (entered ? 1 : 0),
          pointerEvents: isClosing ? 'none' : 'auto',
        }}
      >
        {/* ── Authentic Chat Wallpaper Layer (GPU-promoted + pre-decoded so scrolling/keyboard doesn't tear or repaint) ── */}
        <div style={{
          position: 'absolute',
          inset: 0,
          backgroundImage: chatBgReady ? "url('/chat-bg.png')" : 'none',
          backgroundRepeat: 'repeat',
          backgroundSize: '390px auto',
          opacity: chatBgReady ? 0.45 : 0,
          transition: 'opacity 0.28s ease-out',
          pointerEvents: 'none',
          transform: 'translate3d(0,0,0)',
          zIndex: 0,
        }} />

        {/* ── Top Header ── */}
        <div style={{
          position: 'relative',
          zIndex: 10,
          flexShrink: 0,
          background: '#FFFFFF',
          borderBottom: '1px solid rgba(0,0,0,0.06)',
          padding: '10px 14px',
          display: 'flex',
          alignItems: 'center',
          gap: 12,
          boxShadow: '0 2px 10px rgba(0,0,0,0.025)'
        }}>
          <button
            onClick={handleBackToMatches}
            style={{
              flexShrink: 0,
              background: 'transparent',
              border: 'none',
              cursor: 'pointer',
              color: '#181716',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 38,
              height: 38,
              borderRadius: '50%',
              padding: 0,
              transition: 'background 0.15s'
            }}
            onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(0,0,0,0.04)'; }}
            onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
          >
            <ArrowLeft size={21} strokeWidth={2.2} />
          </button>

          <div onClick={() => otherUser?.id && router.push(`/profile/${otherUser.id}`)} style={{ display: 'flex', alignItems: 'center', gap: 11, flex: 1, cursor: 'pointer', minWidth: 0 }}>
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <SmoothImage
                src={otherUser?.photos?.[0] || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&q=80'}
                alt=""
                loading="eager"
                fetchPriority="high"
                style={{
                  width: 40,
                  height: 40,
                  borderRadius: '50%',
                  objectFit: 'cover',
                  boxShadow: '0 2px 8px rgba(0,0,0,0.08)',
                  background: '#E5E7EB',
                  display: 'block',
                }}
              />
              {isOnline && (
                <div style={{
                  position: 'absolute',
                  bottom: 1,
                  right: 1,
                  width: 10,
                  height: 10,
                  background: '#22C55E',
                  borderRadius: '50%',
                  border: '2px solid white'
                }} />
              )}
            </div>
            <div style={{ minWidth: 0 }}>
              <p style={{
                fontSize: 16,
                fontWeight: 800,
                color: '#181716',
                margin: 0,
                overflow: 'hidden',
                textOverflow: 'ellipsis',
                whiteSpace: 'nowrap',
                letterSpacing: '-0.02em'
              }}>
                {otherUser?.full_name || '...'}
              </p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 4, marginTop: 1 }}>
                <span style={{ width: 6, height: 6, borderRadius: '50%', background: isOnline ? '#22C55E' : '#D1D5DB' }} />
                <span style={{ fontSize: 11.5, color: isOnline ? '#16A34A' : '#9CA3AF', fontWeight: 600 }}>
                  {isOnline ? 'Active now' : 'Offline'}
                </span>
              </div>
            </div>
          </div>

          <div style={{ position: 'relative', flexShrink: 0 }}>
            <button
              onClick={() => setShowMenu(!showMenu)}
              style={{
                background: 'transparent',
                border: 'none',
                cursor: 'pointer',
                color: '#181716',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                width: 38,
                height: 38,
                borderRadius: '50%',
                padding: 0,
                transition: 'background 0.15s'
              }}
              onMouseEnter={(e) => { e.currentTarget.style.background = 'rgba(0,0,0,0.04)'; }}
              onMouseLeave={(e) => { e.currentTarget.style.background = 'transparent'; }}
            >
              <MoreVertical size={20} strokeWidth={2.2} />
            </button>
            {showMenu && (
              <div style={{
                position: 'absolute',
                right: 0,
                top: 44,
                background: 'white',
                borderRadius: 16,
                border: 'none',
                boxShadow: '0 12px 36px rgba(0,0,0,0.12), 0 2px 8px rgba(0,0,0,0.04)',
                padding: 6,
                zIndex: 100,
                minWidth: 160
              }}>
                <button
                  onClick={() => { setShowMenu(false); handleUnmatch(); }}
                  style={{ width: '100%', border: 'none', background: 'none', textAlign: 'left', padding: '10px 14px', borderRadius: 10, fontSize: 13, fontWeight: 500, color: '#374151', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}
                >
                  <UserX size={15} color="#DC2626" /> Unmatch
                </button>
                <button
                  onClick={() => { setShowMenu(false); setShowReportModal(true); }}
                  style={{ width: '100%', border: 'none', background: 'none', textAlign: 'left', padding: '10px 14px', borderRadius: 10, fontSize: 13, fontWeight: 500, color: '#DC2626', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}
                >
                  <ShieldAlert size={15} color="#DC2626" /> Report User
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ── Messages Area (column-reverse natively pins scrollTop = 0 at the bottom before first paint!) ── */}
        <div
          id="chat-msgs"
          ref={msgAreaRef}
          onTouchStart={() => {
            if (!isOverlay && typeof window !== 'undefined' && window.scrollY < 10) {
              window.scrollTo(0, 24);
            }
          }}
          onScroll={(e) => {
            const el = e.currentTarget;
            isNearBottomRef.current = Math.abs(el.scrollTop) < 160;
          }}
          style={{
            position: 'relative',
            zIndex: 1,
            flex: 1,
            minHeight: 0,
            width: '100%',
            padding: '16px 14px 10px',
            display: 'flex',
            flexDirection: 'column-reverse',
            overflowY: 'auto',
            overflowX: 'hidden',
            WebkitOverflowScrolling: 'touch',
            touchAction: 'pan-y',
            overscrollBehavior: 'contain',
          }}
        >
          <div style={{
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
            width: '100%',
            minHeight: 'min-content',
            marginBottom: 'auto',
            marginTop: messages.length === 0 && !loading ? 'auto' : 0,
          }}>

            {/* Loading skeleton (only if zero cached or prefetched messages) */}
            {loading && (
              <div style={{ display: 'flex', flexDirection: 'column', gap: 10, padding: '8px 0' }}>
                {[1, 2, 3].map(i => (
                  <div key={i} style={{ alignSelf: i % 2 === 0 ? 'flex-end' : 'flex-start', width: i === 2 ? '55%' : '70%', height: 38, borderRadius: 20, background: 'rgba(0,0,0,0.05)' }} />
                ))}
              </div>
            )}

            {/* Empty state */}
            {messages.length === 0 && !loading && (
              <div style={{
                textAlign: 'center',
                padding: '32px 20px',
                background: 'transparent',
                maxWidth: 320,
                margin: 'auto auto',
                position: 'relative',
                zIndex: 2,
                pointerEvents: 'none',
              }}>
                <div style={{
                  position: 'relative',
                  width: 76,
                  height: 76,
                  margin: '0 auto 16px',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                }}>
                  <div style={{
                    position: 'absolute',
                    inset: -14,
                    borderRadius: '50%',
                    background: 'radial-gradient(circle, rgba(255, 106, 57, 0.22) 0%, rgba(255, 150, 110, 0.06) 55%, transparent 75%)',
                    filter: 'blur(10px)',
                    pointerEvents: 'none',
                  }} />
                  <img
                    src="/logo.png"
                    alt="Cupid"
                    style={{
                      width: 72,
                      height: 72,
                      objectFit: 'contain',
                      position: 'relative',
                      zIndex: 2,
                      filter: 'drop-shadow(0 6px 18px rgba(255, 90, 54, 0.22))',
                    }}
                  />
                </div>

                <h3 style={{
                  fontFamily: '"Plus Jakarta Sans", sans-serif',
                  fontSize: 22,
                  fontWeight: 800,
                  color: '#181716',
                  margin: '0 0 6px 0',
                  letterSpacing: '-0.025em'
                }}>
                  It's a Connection!
                </h3>

                <p style={{
                  fontSize: 14,
                  color: '#6B7280',
                  margin: '0 auto 14px',
                  lineHeight: 1.45,
                  fontWeight: 500,
                  maxWidth: 260,
                }}>
                  You and {otherUser?.full_name || '...'} are ready to talk.
                </p>

                {otherUser?.city && (
                  <span style={{
                    display: 'inline-flex',
                    alignItems: 'center',
                    gap: 5,
                    background: 'rgba(255, 255, 255, 0.75)',
                    border: '1px solid rgba(255, 106, 57, 0.16)',
                    borderRadius: 20,
                    padding: '5px 14px',
                    fontSize: 12,
                    color: '#E03522',
                    fontWeight: 650,
                    boxShadow: '0 2px 8px rgba(0, 0, 0, 0.03)'
                  }}>
                    <MapPin size={12} color="#FF6A39" /> {otherUser.city}
                  </span>
                )}
              </div>
            )}

            {/* Messages */}
            {renderedMessages}
            <div style={{ height: 4, flexShrink: 0 }} />
          </div>
        </div>

        {/* Reply Preview Bar */}
        {replyingTo && (() => {
          const parsed = parseMessageContent(replyingTo.content);
          return (
            <div style={{
              position: 'relative',
              zIndex: 10,
              flexShrink: 0,
              background: '#FFFFFF',
              borderTop: '1px solid rgba(0,0,0,0.06)',
              boxShadow: '0 -2px 10px rgba(0,0,0,0.03)',
              padding: '10px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              overflow: 'hidden',
              animation: 'msgIn 0.18s cubic-bezier(0.16, 1, 0.3, 1)'
            }}>
              <div style={{ borderLeft: '3px solid #FF5A36', paddingLeft: 12, minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#FF5A36', marginBottom: 2 }}>
                  Replying to {replyingTo.sender_id === myId ? 'yourself' : (otherUser?.full_name || 'Someone')}
                </div>
                <div style={{ fontSize: 12, color: '#6B7280', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {isStickerMsg(parsed.text) ? 'Sticker' : parsed.text}
                </div>
              </div>
              <button
                onClick={() => setReplyingTo(null)}
                style={{
                  background: 'none',
                  border: 'none',
                  color: '#9CA3AF',
                  cursor: 'pointer',
                  fontSize: 16,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  padding: 4
                }}
              >
                ✕
              </button>
            </div>
          );
        })()}

        {/* Sticker Picker popover */}
        {showStickerPicker && (
          <div style={{
            position: 'absolute',
            bottom: 80,
            left: 12,
            right: 12,
            background: 'white',
            borderRadius: 24,
            border: 'none',
            boxShadow: '0 16px 44px rgba(0, 0, 0, 0.14)',
            padding: '16px 16px 14px',
            zIndex: 1000,
            animation: 'msgIn 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              <span style={{ fontSize: 13, fontWeight: 700, color: '#FF5A36' }}>Send Sticker</span>
              <button onClick={() => setShowStickerPicker(false)} style={{ background: 'none', border: 'none', color: '#9CA3AF', cursor: 'pointer', fontSize: 18, fontWeight: 300, display: 'flex', alignItems: 'center' }}>✕</button>
            </div>

            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(4, 1fr)', gap: 10, maxHeight: 220, overflowY: 'auto' }}>
              {STICKERS.map((st) => (
                <button
                  key={st.url}
                  onClick={() => {
                    sendSticker(st.url);
                    setShowStickerPicker(false);
                  }}
                  style={{
                    background: '#FAFAFA',
                    border: 'none',
                    borderRadius: 16,
                    padding: 8,
                    cursor: 'pointer',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    transition: 'transform 0.15s, background 0.15s',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.transform = 'scale(1.08)';
                    e.currentTarget.style.background = '#FFF5F2';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.transform = 'scale(1)';
                    e.currentTarget.style.background = '#FAFAFA';
                  }}
                >
                  <img src={st.url} alt="sticker" style={{ width: 50, height: 50, objectFit: 'contain' }} />
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ── Input Bar ── */}
        <div style={{
          position: 'relative',
          zIndex: 10,
          flexShrink: 0,
          padding: '10px 14px 16px',
          background: '#FFFFFF',
          borderTop: '1px solid rgba(0,0,0,0.06)',
          boxShadow: '0 -2px 14px rgba(0,0,0,0.025)',
          display: 'flex',
          gap: 10,
          alignItems: 'flex-end',
          paddingBottom: 'max(16px, env(safe-area-inset-bottom))',
        }}>
          <button
            onClick={() => setShowStickerPicker(!showStickerPicker)}
            style={{
              width: 42,
              height: 42,
              borderRadius: '50%',
              background: showStickerPicker ? '#FFF0EB' : '#F4F4F5',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
              color: showStickerPicker ? '#FF5A36' : '#71717A',
              transition: 'all 0.15s'
            }}
          >
            <Smile size={21} strokeWidth={2} />
          </button>

          <textarea
            id="chat-input"
            ref={inputRef}
            value={newMsg}
            onChange={handleMsgChange}
            onKeyDown={handleKeyDown}
            onFocus={() => {
              if (isNearBottomRef.current && msgAreaRef.current) {
                setTimeout(() => {
                  if (msgAreaRef.current && isNearBottomRef.current) {
                    msgAreaRef.current.scrollTop = 0;
                  }
                }, 260);
              }
            }}
            placeholder="Write something sweet..."
            rows={1}
            style={{
              flex: 1,
              height: 42,
              minHeight: 42,
              background: '#F4F4F5',
              border: 'none',
              borderRadius: 22,
              padding: '10px 16px',
              color: '#181716',
              fontSize: 15,
              fontWeight: 600,
              letterSpacing: '-0.01em',
              outline: 'none',
              resize: 'none',
              fontFamily: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif',
              lineHeight: '22px',
              maxHeight: 96,
              overflowY: isInputScrollable ? 'auto' : 'hidden',
              boxShadow: 'none',
            }}
          />
          <button
            className="send-btn"
            onPointerDown={(e) => {
              e.preventDefault();
              sendMessage();
            }}
            disabled={!newMsg.trim() || sending}
            style={{
              width: 42,
              height: 42,
              borderRadius: '50%',
              background: newMsg.trim() ? '#FF5A36' : '#F4F4F5',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: newMsg.trim() ? 'pointer' : 'default',
              flexShrink: 0,
              boxShadow: newMsg.trim() ? '0 4px 14px rgba(255, 90, 54, 0.3)' : 'none',
              transition: 'all 0.2s ease',
            }}
          >
            <Send size={17} color={newMsg.trim() ? 'white' : '#A1A1AA'} strokeWidth={2.2} />
          </button>
        </div>

        {/* ── Report Modal ── */}
        {showReportModal && (
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.55)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
            <div style={{ background: 'white', borderRadius: 24, padding: 24, maxWidth: 400, width: '100%', boxShadow: '0 20px 50px rgba(0,0,0,0.2)' }}>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: '#111827', marginBottom: 6, fontFamily: '"Plus Jakarta Sans", sans-serif' }}>
                Report {otherUser?.full_name}
              </h3>
              <p style={{ fontSize: 12.5, color: '#6B7280', marginBottom: 16 }}>Select a reason. This will be reviewed by admin.</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                {['Inappropriate behaviour / messages', 'Fake profile / Scam / Spam', 'Harassment or bullying', 'Other'].map(r => (
                  <label key={r} style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: 8,
                    fontSize: 13,
                    color: '#374151',
                    cursor: 'pointer',
                    padding: '10px 14px',
                    borderRadius: 12,
                    border: 'none',
                    background: reportReason === r ? '#FFF0EB' : '#F4F4F5'
                  }}>
                    <input type="radio" name="report_reason" checked={reportReason === r} onChange={() => setReportReason(r)} style={{ accentColor: '#FF5A36' }} /> {r}
                  </label>
                ))}
              </div>
              <textarea
                placeholder="More details (optional)..."
                value={reportDetails}
                onChange={e => setReportDetails(e.target.value)}
                style={{ width: '100%', height: 80, border: 'none', background: '#F4F4F5', borderRadius: 12, padding: '10px 14px', fontSize: 13, outline: 'none', resize: 'none', marginBottom: 20, boxSizing: 'border-box', fontFamily: '"Plus Jakarta Sans", sans-serif' }}
              />
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={() => setShowReportModal(false)} style={{ flex: 1, background: '#F4F4F5', border: 'none', borderRadius: 12, padding: 12, fontSize: 13, fontWeight: 600, color: '#4B5563', cursor: 'pointer' }}>Cancel</button>
                <button onClick={handleReportSubmit} disabled={!reportReason} style={{ flex: 2, background: '#FF5A36', border: 'none', borderRadius: 12, padding: 12, fontSize: 13, fontWeight: 700, color: 'white', cursor: reportReason ? 'pointer' : 'default', opacity: reportReason ? 1 : 0.6, boxShadow: reportReason ? '0 4px 14px rgba(255, 90, 54, 0.3)' : 'none' }}>Submit & Unmatch</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
