'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { ArrowLeft, Send, MapPin, Sparkles, MoreVertical, ShieldAlert, UserX, Reply, Smile } from 'lucide-react';
import toast from 'react-hot-toast';

const STICKERS = [
  { url: 'https://raw.githubusercontent.com/saurabhdaware/peach-goma-stickers/master/stickers/1.gif', emoji: '👋' },
  { url: 'https://raw.githubusercontent.com/saurabhdaware/peach-goma-stickers/master/stickers/2.gif', emoji: '💖' },
  { url: 'https://raw.githubusercontent.com/saurabhdaware/peach-goma-stickers/master/stickers/3.gif', emoji: '😘' },
  { url: 'https://raw.githubusercontent.com/saurabhdaware/peach-goma-stickers/master/stickers/4.gif', emoji: '🥰' },
  { url: 'https://raw.githubusercontent.com/saurabhdaware/peach-goma-stickers/master/stickers/5.gif', emoji: '😭' },
  { url: 'https://raw.githubusercontent.com/saurabhdaware/peach-goma-stickers/master/stickers/6.gif', emoji: '😡' },
  { url: 'https://raw.githubusercontent.com/saurabhdaware/peach-goma-stickers/master/stickers/7.gif', emoji: '😳' },
  { url: 'https://raw.githubusercontent.com/saurabhdaware/peach-goma-stickers/master/stickers/8.gif', emoji: '🕺' },
  { url: 'https://raw.githubusercontent.com/saurabhdaware/peach-goma-stickers/master/stickers/9.gif', emoji: '💘' },
  { url: 'https://raw.githubusercontent.com/saurabhdaware/peach-goma-stickers/master/stickers/11.gif', emoji: '💋' },
  { url: 'https://raw.githubusercontent.com/saurabhdaware/peach-goma-stickers/master/stickers/12.gif', emoji: '🤦' },
  { url: 'https://raw.githubusercontent.com/saurabhdaware/peach-goma-stickers/master/stickers/13.gif', emoji: '🎉' }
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
    } catch (e) {}
  }
  return {
    isReply: false,
    replyTo: null,
    text: content
  };
}

function isStickerMsg(text: string) {
  return text && text.startsWith('sticker:');
}

/* ─── Premium tick component (WhatsApp style, warm orange-brown) ─── */
function MessageTicks({ isTemp, isRead }: { isTemp: boolean; isRead: boolean }) {
  // warm orangish-brown when read, soft white when delivered, very faint when sending
  const tickColor = isTemp ? 'rgba(255,255,255,0.3)' : isRead ? '#E8914A' : 'rgba(255,255,255,0.5)';
  return (
    <svg width="18" height="11" viewBox="0 0 18 11" fill="none"
      style={{ display:'inline-block', verticalAlign:'middle', marginLeft:4, flexShrink:0 }}>
      {/* First tick */}
      <path d="M1 5.5L4.5 9L10 2"
        stroke={tickColor} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"
        style={{ transition: 'stroke 0.35s ease' }}/>
      {/* Second tick — hidden while sending */}
      {!isTemp && (
        <path d="M6 5.5L9.5 9L15 2"
          stroke={tickColor} strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round"
          style={{ transition: 'stroke 0.35s ease' }}/>
      )}
    </svg>
  );
}

export default function ChatPage() {
  const router = useRouter();
  const params = useParams();
  const matchId = params.matchId as string;
  const [messages, setMessages] = useState<any[]>([]);
  const [newMsg, setNewMsg] = useState('');
  const [myId, setMyId] = useState('');
  const [otherUser, setOtherUser] = useState<any>(null);
  const [loading, setLoading] = useState(true);
  const [sending, setSending] = useState(false);
  const [onlineUsers, setOnlineUsers] = useState<string[]>([]);
  const [myName, setMyName] = useState('Someone');
  const [isOtherUserInChat, setIsOtherUserInChat] = useState(false);
  const otherUserRef = useRef<any>(null);

  useEffect(() => {
    otherUserRef.current = otherUser;
  }, [otherUser]);

  const msgAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [showMenu, setShowMenu] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  // inputHeight tracks textarea rows — avoids layout shift on content change
  const [inputRows, setInputRows] = useState(1);

  // Sticker & Swipe to Reply States
  const [showStickerPicker, setShowStickerPicker] = useState(false);
  const [replyingTo, setReplyingTo] = useState<any | null>(null);
  const [swipedMessageId, setSwipedMessageId] = useState<string | null>(null);
  const [swipeOffset, setSwipeOffset] = useState<number>(0);
  const touchStartX = useRef<number>(0);

  // GIPHY & Sticker picker tabs
  const [activePickerTab, setActivePickerTab] = useState<'stickers' | 'gifs'>('stickers');
  const [gifQuery, setGifQuery] = useState('');
  const [gifs, setGifs] = useState<any[]>([]);
  const [gifsLoading, setGifsLoading] = useState(false);

  /* scrollToBottom — MUST be before any useEffect that uses it */
  const scrollToBottom = useCallback((instant = false) => {
    const el = msgAreaRef.current;
    if (!el) return;
    if (instant) {
      el.scrollTop = el.scrollHeight;
    } else {
      const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
      if (dist < 400) el.scrollTop = el.scrollHeight;
    }
  }, []);

  /* ── Unmatch / Report handlers ── */
  const handleUnmatch = async () => {
    if (!otherUser) return;
    if (!window.confirm(`Unmatch with ${otherUser.full_name}?`)) return;
    try {
      const res = await fetch('/api/unmatch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ matchId, myId, otherId: otherUser.id }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success('Unmatched.'); router.push('/matches');
    } catch (err: any) { toast.error('Failed: ' + err.message); }
  };

  const handleReportSubmit = async () => {
    if (!reportReason || !otherUser) return;
    try {
      const { error } = await supabase.from('reports').insert({ reporter_id: myId, reported_id: otherUser.id, reason: reportReason, details: reportDetails });
      if (error) throw error;
      const res = await fetch('/api/unmatch', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ matchId, myId, otherId: otherUser.id }) });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error);
      toast.success('Reported.'); setShowReportModal(false); router.push('/matches');
    } catch (err: any) { toast.error('Failed: ' + err.message); }
  };

  /* ── Init: load from cache instantly, then fetch in background ── */
  useEffect(() => {
    const init = async () => {
      try {
        // 1. Instantly paint cached profile (from matches page sessionStorage)
        if (typeof window !== 'undefined') {
          try {
            const cached = sessionStorage.getItem('cupid_matches_data');
            if (cached) {
              const { matches: cachedMatches } = JSON.parse(cached);
              const found = cachedMatches?.find((m: any) => m.id === matchId);
              if (found?.other) setOtherUser(found.other);
            }
          } catch {}
        }

        // 2. Auth check (fast — supabase caches session in memory)
        const { data: { session } } = await supabase.auth.getSession();
        let user = session?.user;
        if (!user) {
          const { data: { user: u } } = await supabase.auth.getUser();
          user = u ?? undefined;
        }
        if (!user) { router.push('/login'); return; }
        setMyId(user.id);

        // 3. Parallel fetch: my profile + messages
        const [meRes, msgsRes] = await Promise.all([
          supabase.from('profiles').select('id,full_name,status,expires_at').eq('id', user.id).single(),
          supabase.from('messages').select('*').eq('match_id', matchId).order('created_at', { ascending: true }),
        ]);

        const me = meRes.data;
        if (!me) { router.push('/signup'); return; }
        setMyName(me.full_name || 'Someone');
        if (me.status === 'expired' || (me.status === 'approved' && me.expires_at && new Date(me.expires_at) < new Date())) { router.push('/payment'); return; }
        if (me.status !== 'approved') { router.push('/pending'); return; }

        setMessages(msgsRes.data || []);
        setLoading(false);
        // Scroll to bottom after DOM paints — double rAF ensures layout is complete
        requestAnimationFrame(() => requestAnimationFrame(() => {
          setTimeout(() => scrollToBottom(true), 50);
        }));

        // 4. If otherUser not cached, fetch in background (non-blocking)
        if (!sessionStorage.getItem('cupid_matches_data')) {
          const matchRes = await supabase.from('matches').select('*').eq('id', matchId).single();
          if (matchRes.data) {
            const otherId = matchRes.data.user1_id === user.id ? matchRes.data.user2_id : matchRes.data.user1_id;
            const { data: profile } = await supabase.from('profiles').select('id,full_name,photos,city,occupation').eq('id', otherId).single();
            if (profile) setOtherUser(profile);
          }
        }

        // 5. Mark messages read (non-blocking)
        supabase.from('messages').update({ read: true }).eq('match_id', matchId).neq('sender_id', user.id).then();
      } catch (err: any) {
        console.error('Chat init error:', err);
        toast.error('Failed to load chat.');
        setLoading(false);
      }
    };
    init();
  }, [matchId, router]);

  /* ── Real-time messages subscription ── */
  useEffect(() => {
    if (!myId) return;

    const msgChannel = supabase.channel(`chat_messages:${matchId}`, {
      config: {
        presence: {
          key: myId,
        },
      },
    })
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `match_id=eq.${matchId}` }, (payload) => {
        setMessages(prev => {
          const exists = prev.some(
            m => m.id === payload.new.id ||
            (m.sender_id === payload.new.sender_id && m.content === payload.new.content && typeof m.id === 'string' && m.id.startsWith('temp-'))
          );

          let updated = exists
            ? prev.map(m =>
                (m.sender_id === payload.new.sender_id && m.content === payload.new.content && typeof m.id === 'string' && m.id.startsWith('temp-'))
                  ? payload.new : m
              )
            : [...prev, payload.new];

          // KEY FIX: If the OTHER user just sent a message, they clearly had the chat open
          // and would have seen (read) all our previously sent messages.
          // Mark all our messages as read locally for instant tick update.
          if (payload.new.sender_id !== myId) {
            updated = updated.map(m =>
              m.sender_id === myId ? { ...m, read: true } : m
            );
          }

          return updated;
        });
        setTimeout(() => scrollToBottom(true), 30);
      })
      .on('postgres_changes', { event: 'UPDATE', schema: 'public', table: 'messages', filter: `match_id=eq.${matchId}` }, (payload) => {
        // Backup: DB-driven read status update
        setMessages(prev => prev.map(m => m.id === payload.new.id ? { ...m, read: payload.new.read } : m));
      })
      .on('presence', { event: 'sync' }, () => {
        const presenceState = msgChannel.presenceState();
        const otherId = otherUserRef.current?.id;
        if (otherId) {
          const isPresent = Object.keys(presenceState).includes(otherId);
          setIsOtherUserInChat(isPresent);
        }
      });

    msgChannel.subscribe(async (status) => {
      if (status === 'SUBSCRIBED') {
        await msgChannel.track({ in_chat: true });
      }
    });

    const matchChannel = supabase.channel(`chat_match:${matchId}`)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'matches', filter: `id=eq.${matchId}` }, () => {
        toast.error('Connection no longer active.'); router.push('/matches');
      }).subscribe();

    return () => { 
      supabase.removeChannel(msgChannel); 
      supabase.removeChannel(matchChannel); 
    };
  }, [matchId, scrollToBottom, router, myId]);

  /* ── Online presence ── */
  useEffect(() => {
    let presenceChannel: any;
    const setup = async () => {
      const session = (await supabase.auth.getSession()).data.session;
      const user = session?.user;
      if (!user) return;
      presenceChannel = supabase.channel('online-users', { config: { presence: { key: user.id } } });
      presenceChannel.on('presence', { event: 'sync' }, () => setOnlineUsers(Object.keys(presenceChannel.presenceState())));
      presenceChannel.subscribe(async (s: string) => { if (s === 'SUBSCRIBED') await presenceChannel.track({ online_at: new Date().toISOString() }); });
    };
    setup();
    return () => { if (presenceChannel) supabase.removeChannel(presenceChannel); };
  }, []);

  /* ── Visual Viewport — keyboard open/close: NO layout shift ── */
  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;
    const container = document.getElementById('chat-container');
    if (!container) return;
    const handleResize = () => {
      const vv = window.visualViewport!;
      // Directly set the container height — no state update = no re-render flash
      container.style.height = `${vv.height}px`;
      container.style.top = `${vv.offsetTop}px`;
      scrollToBottom(true);
    };
    window.visualViewport.addEventListener('resize', handleResize);
    window.visualViewport.addEventListener('scroll', handleResize);
    handleResize();
    return () => {
      window.visualViewport?.removeEventListener('resize', handleResize);
      window.visualViewport?.removeEventListener('scroll', handleResize);
    };
  }, [scrollToBottom]);

  /* ── Scroll on new messages ── */
  useEffect(() => {
    if (!loading) scrollToBottom(messages.length <= 1);
  }, [messages, loading, scrollToBottom]);

  /* ── GIPHY Search & Trending Fetch ── */
  const fetchGifs = useCallback(async (query: string) => {
    setGifsLoading(true);
    try {
      const url = query.trim()
        ? `https://api.giphy.com/v1/gifs/search?q=${encodeURIComponent(query)}&api_key=dc6zaTOxFJmzC&limit=12`
        : `https://api.giphy.com/v1/gifs/trending?api_key=dc6zaTOxFJmzC&limit=12`;
      const res = await fetch(url);
      const data = await res.json();
      if (data.data) {
        setGifs(data.data);
      }
    } catch (e) {
      console.error('Error fetching GIFs:', e);
    } finally {
      setGifsLoading(false);
    }
  }, []);

  useEffect(() => {
    if (activePickerTab !== 'gifs') return;
    const timer = setTimeout(() => {
      fetchGifs(gifQuery);
    }, 450);
    return () => clearTimeout(timer);
  }, [gifQuery, activePickerTab, fetchGifs]);

  /* ── Auto-resize textarea ── */
  const handleMsgChange = (e: React.ChangeEvent<HTMLTextAreaElement>) => {
    setNewMsg(e.target.value);
    const rows = Math.min(4, Math.max(1, Math.floor(e.target.scrollHeight / 24)));
    setInputRows(rows);
  };

  /* ── Send sticker ── */
  const sendSticker = async (stickerUrl: string) => {
    if (sending) return;
    setSending(true);

    const content = `sticker:${stickerUrl}`;
    const tempId = `temp-${Date.now()}`;
    const tempMsg = { id: tempId, match_id: matchId, sender_id: myId, content, read: false, created_at: new Date().toISOString() };
    setMessages(prev => [...prev, tempMsg]);
    setTimeout(() => scrollToBottom(true), 20);

    try {
      const { data: insertedMsg, error: insertError } = await supabase
        .from('messages')
        .insert({ match_id: matchId, sender_id: myId, content, read: false })
        .select().single();
      if (insertError) throw insertError;
      setMessages(prev => prev.map(m => m.id === tempId ? insertedMsg : m));

      if (otherUser?.id && !isOtherUserInChat) {
        fetch('/api/push-notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ recipientId: otherUser.id, type: 'message', senderName: myName, content: 'Sent you a sticker 🖼️', url: `/chat/${matchId}` })
        }).catch(() => {});
      }
    } catch (err: any) {
      toast.error('Failed to send sticker.');
      setMessages(prev => prev.filter(m => m.id !== tempId));
    } finally {
      setSending(false);
    }
  };

  /* ── Send message ── */
  const sendMessage = async () => {
    const content = newMsg.trim();
    if (!content || sending) return;
    if (content.length > 2000) { toast.error('Message too long (max 2000 chars).'); return; }
    setSending(true);
    setNewMsg('');
    setInputRows(1);

    const parsedParent = replyingTo ? parseMessageContent(replyingTo.content) : null;
    const parentText = replyingTo ? (isStickerMsg(parsedParent!.text) ? '🖼️ Sticker' : parsedParent!.text) : '';
    const tempId = `temp-${Date.now()}`;
    
    // Construct local reply block if replying to a message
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

    const tempMsg = { id: tempId, match_id: matchId, sender_id: myId, content: localContent, read: false, created_at: new Date().toISOString() };
    setMessages(prev => [...prev, tempMsg]);
    setReplyingTo(null); // Clear reply layout
    setTimeout(() => scrollToBottom(true), 20);

    try {
      const { data: insertedMsg, error: insertError } = await supabase
        .from('messages')
        .insert({ match_id: matchId, sender_id: myId, content: localContent, read: false })
        .select().single();
      if (insertError) throw insertError;
      setMessages(prev => prev.map(m => m.id === tempId ? insertedMsg : m));

      if (otherUser?.id && !isOtherUserInChat) {
        fetch('/api/push-notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ recipientId: otherUser.id, type: 'message', senderName: myName, content, url: `/chat/${matchId}` })
        }).catch(() => {});
      }
    } catch (err: any) {
      toast.error('Failed to send.');
      setMessages(prev => prev.filter(m => m.id !== tempId));
    } finally {
      setSending(false);
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const fmt = (ts: string) => new Date(ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const isOnline = otherUser && onlineUsers.includes(otherUser.id);

  return (
    <>
      <style>{`
        @keyframes msgIn {
          from { opacity:0; transform:translateY(8px) scale(0.97); }
          to   { opacity:1; transform:translateY(0) scale(1); }
        }
        .msg-bubble { animation: msgIn 0.22s cubic-bezier(0.16,1,0.3,1) both; }
        #chat-msgs { overflow-y:auto; -webkit-overflow-scrolling:touch; overscroll-behavior:contain; }
        #chat-msgs::-webkit-scrollbar { display:none; }
        #chat-container { position:fixed; top:0; left:0; width:100%; height:100dvh; display:flex; flex-direction:column; font-family:'Inter',sans-serif; }
        .send-btn { transition: background 0.2s, box-shadow 0.2s, transform 0.1s; }
        .send-btn:active { transform: scale(0.92); }
        #chat-input { transition: border-color 0.2s; }
        #chat-input:focus { border-color:#FF6A39; outline:none; }
      `}</style>

      <div id="chat-container"
        style={{
          background: `radial-gradient(circle, rgba(255,106,57,0.12) 1.2px, transparent 1.2px),
                       radial-gradient(circle, rgba(88,28,63,0.07) 1px, transparent 1px)`,
          backgroundColor: '#FEF0E8',
          backgroundSize: '28px 28px, 56px 56px',
          backgroundPosition: '0 0, 14px 14px',
        }}>

        {/* ── Header ── */}
        <div style={{ flexShrink:0, background:'rgba(255,255,255,0.96)', backdropFilter:'blur(20px)', WebkitBackdropFilter:'blur(20px)', borderBottom:'1px solid rgba(28,25,23,0.07)', padding:'10px 14px', display:'flex', alignItems:'center', gap:12, zIndex:10, boxShadow:'0 2px 12px rgba(0,0,0,0.04)' }}>
          <button onClick={() => router.push('/matches')} style={{ flexShrink:0, background:'white', border:'1px solid #E5E7EB', cursor:'pointer', color:'#6B7280', display:'flex', alignItems:'center', justifyContent:'center', width:38, height:38, borderRadius:12, boxShadow:'0 2px 8px rgba(0,0,0,0.03)' }}>
            <ArrowLeft size={18} />
          </button>
          <div onClick={() => otherUser?.id && router.push(`/profile/${otherUser.id}`)} style={{ display:'flex', alignItems:'center', gap:10, flex:1, cursor:'pointer', minWidth:0 }}>
            <div style={{ position:'relative', flexShrink:0 }}>
              <img src={otherUser?.photos?.[0] || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&q=80'} alt="" style={{ width:42, height:42, borderRadius:'50%', objectFit:'cover', border:'2.5px solid #FF6A39', boxShadow:'0 2px 10px rgba(255,106,57,0.2)' }} />
              {isOnline && <div style={{ position:'absolute', bottom:0, right:0, width:10, height:10, background:'#22C55E', borderRadius:'50%', border:'2px solid white' }} />}
            </div>
            <div style={{ minWidth:0 }}>
              <p style={{ fontSize:15, fontWeight:700, color:'#111827', margin:0, overflow:'hidden', textOverflow:'ellipsis', whiteSpace:'nowrap' }}>{otherUser?.full_name || '...'}</p>
              <span style={{ fontSize:11, color: isOnline ? '#22C55E' : '#9CA3AF', fontWeight:600 }}>{isOnline ? '● Active now' : '○ Offline'}</span>
            </div>
          </div>
          <div style={{ position:'relative', flexShrink:0 }}>
            <button onClick={() => setShowMenu(!showMenu)} style={{ background:'white', border:'1px solid #E5E7EB', cursor:'pointer', color:'#6B7280', display:'flex', alignItems:'center', justifyContent:'center', width:38, height:38, borderRadius:12 }}>
              <MoreVertical size={18} />
            </button>
            {showMenu && (
              <div style={{ position:'absolute', right:0, top:44, background:'white', borderRadius:12, border:'1px solid rgba(28,25,23,0.08)', boxShadow:'0 8px 30px rgba(0,0,0,0.1)', padding:6, zIndex:100, minWidth:160 }}>
                <button onClick={() => { setShowMenu(false); handleUnmatch(); }} style={{ width:'100%', border:'none', background:'none', textAlign:'left', padding:'10px 14px', borderRadius:8, fontSize:13, color:'#374151', cursor:'pointer', display:'flex', alignItems:'center', gap:8 }}>
                  <UserX size={15} color="#DC2626" /> Unmatch
                </button>
                <button onClick={() => { setShowMenu(false); setShowReportModal(true); }} style={{ width:'100%', border:'none', background:'none', textAlign:'left', padding:'10px 14px', borderRadius:8, fontSize:13, color:'#DC2626', cursor:'pointer', display:'flex', alignItems:'center', gap:8 }}>
                  <ShieldAlert size={15} color="#DC2626" /> Report User
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ── Messages Area ── */}
        <div id="chat-msgs" ref={msgAreaRef} style={{ flex:1, padding:'14px 12px 8px', display:'flex', flexDirection:'column', gap:4, overflowY:'auto' }}>

          {/* Loading skeleton */}
          {loading && (
            <div style={{ display:'flex', flexDirection:'column', gap:10, padding:'8px 0' }}>
              {[1,2,3].map(i => (
                <div key={i} style={{ alignSelf: i%2===0 ? 'flex-end' : 'flex-start', width: i===2?'55%':'70%', height:38, borderRadius:18, background:'rgba(0,0,0,0.06)', animation:'msgIn 0.3s ease both' }} />
              ))}
            </div>
          )}

          {/* Empty state */}
          {messages.length === 0 && !loading && (
            <div style={{ textAlign:'center', padding:'28px 20px', background:'rgba(255,255,255,0.8)', backdropFilter:'blur(10px)', borderRadius:24, border:'1px solid rgba(255,106,57,0.12)', boxShadow:'0 4px 20px rgba(0,0,0,0.04)', maxWidth:320, margin:'20px auto' }}>
              <div style={{ fontSize:38, marginBottom:10 }}>💕</div>
              <h3 style={{ fontFamily:'Georgia, serif', fontSize:17, fontWeight:700, color:'#111827', margin:'0 0 6px 0', display:'flex', alignItems:'center', justifyContent:'center', gap:6 }}>
                It's a Connection! <Sparkles size={15} color="#FF6A39" fill="#FF6A39" />
              </h3>
              <p style={{ fontSize:13, color:'#6B7280', margin:'0 0 12px 0' }}>You and {otherUser?.full_name || '...'} are ready to talk.</p>
              {otherUser?.city && <span style={{ display:'inline-flex', alignItems:'center', gap:4, background:'#FDF8F5', border:'1px solid rgba(255,106,57,0.15)', borderRadius:20, padding:'4px 12px', fontSize:12, color:'#FF6A39', fontWeight:600 }}><MapPin size={12}/> {otherUser.city}</span>}
            </div>
          )}

          {/* Messages */}
          {messages.map((msg, i) => {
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
                key={msg.id} 
                id={`msg-${msg.id}`} 
                className="msg-bubble"
                style={{ 
                  display:'flex', 
                  flexDirection:'column', 
                  alignItems: isMe ? 'flex-end' : 'flex-start', 
                  alignSelf: isMe ? 'flex-end' : 'flex-start', 
                  maxWidth:'78%', 
                  marginTop: grouped ? 1 : 8,
                  position: 'relative',
                  transform: swipedMessageId === msg.id ? `translate3d(${swipeOffset}px, 0, 0)` : 'none',
                  transition: swipedMessageId === msg.id ? 'none' : 'transform 0.2s cubic-bezier(0.16, 1, 0.3, 1)',
                  touchAction: 'pan-y'
                }}
                onTouchStart={(e) => {
                  touchStartX.current = e.touches[0].clientX;
                  setSwipedMessageId(msg.id);
                }}
                onTouchMove={(e) => {
                  if (swipedMessageId !== msg.id) return;
                  const diffX = e.touches[0].clientX - touchStartX.current;
                  if (diffX > 0) {
                    setSwipeOffset(Math.min(diffX, 80));
                  }
                }}
                onTouchEnd={() => {
                  if (swipedMessageId === msg.id && swipeOffset > 60) {
                    setReplyingTo(msg);
                  }
                  setSwipeOffset(0);
                  setSwipedMessageId(null);
                }}
              >
                {/* Swipe to reply helper icon */}
                {swipedMessageId === msg.id && swipeOffset > 15 && (
                  <div style={{
                    position: 'absolute',
                    left: -35,
                    top: '50%',
                    transform: 'translateY(-50%)',
                    opacity: Math.min(1, swipeOffset / 50),
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    color: '#FF6A39'
                  }}>
                    <Reply size={16} />
                  </div>
                )}

                <div style={{
                  padding: isSticker ? '0px' : '9px 13px',
                  fontSize:14,
                  lineHeight:1.55,
                  borderRadius: isMe
                    ? (grouped ? '18px 4px 4px 18px' : '18px 4px 18px 18px')
                    : (grouped ? '4px 18px 18px 4px' : '4px 18px 18px 18px'),
                  background: isSticker
                    ? 'transparent'
                    : isMe 
                      ? 'linear-gradient(135deg, #581C3F, #FF6A39)' 
                      : 'white',
                  color: isMe ? 'white' : '#374151',
                  boxShadow: isSticker ? 'none' : isMe ? '0 2px 12px rgba(255,106,57,0.2)' : '0 1px 6px rgba(0,0,0,0.06)',
                  border: isSticker ? 'none' : isMe ? 'none' : '1px solid rgba(28,25,23,0.06)',
                  wordBreak:'break-word',
                  opacity: isTemp ? 0.75 : 1,
                  transition:'opacity 0.3s',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 4
                }}>
                  {/* Reply Quote Block inside bubble */}
                  {parsed.isReply && parsed.replyTo && (
                    <div 
                      onClick={() => {
                        const el = document.getElementById(`msg-${parsed.replyTo.id}`);
                        if (el) {
                          el.scrollIntoView({ behavior: 'smooth', block: 'center' });
                          const originalBg = el.style.backgroundColor;
                          el.style.backgroundColor = 'rgba(255, 106, 57, 0.25)';
                          setTimeout(() => {
                            el.style.backgroundColor = originalBg;
                          }, 800);
                        }
                      }}
                      style={{
                        background: isMe ? 'rgba(0,0,0,0.15)' : 'rgba(0,0,0,0.04)',
                        borderLeft: `3px solid ${isMe ? '#FFFFFF' : '#FF6A39'}`,
                        borderRadius: 6,
                        padding: '6px 10px',
                        fontSize: 11,
                        color: isMe ? '#E5E7EB' : '#4B5563',
                        cursor: 'pointer',
                        marginBottom: 4,
                        maxWidth: '100%',
                        display: 'flex',
                        flexDirection: 'column',
                        gap: 2
                      }}
                    >
                      <span style={{ fontWeight: 700, fontSize: 10, color: isMe ? '#FFD4C2' : '#FF6A39' }}>
                        {parsed.replyTo.senderName}
                      </span>
                      <span style={{ 
                        whiteSpace: 'nowrap', 
                        overflow: 'hidden', 
                        textOverflow: 'ellipsis',
                        fontSize: 11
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
                    parsed.text
                  )}
                </div>
                <div style={{ display:'flex', alignItems:'center', gap:3, marginTop:2 }}>
                  <span style={{ fontSize:9, color:'#9CA3AF', fontWeight:500 }}>{fmt(msg.created_at)}</span>
                  {isMe && <MessageTicks isTemp={isTemp} isRead={!!msg.read} />}
                </div>
              </div>
            );
          })}
          <div style={{ height:2, flexShrink:0 }} />
        </div>

        {/* Reply Preview Bar */}
        {replyingTo && (() => {
          const parsed = parseMessageContent(replyingTo.content);
          return (
            <div style={{
              flexShrink:0,
              background: '#FFF5F2',
              borderTop: '1.5px solid rgba(255, 106, 57, 0.15)',
              padding: '10px 16px',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              gap: 12,
              animation: 'msgIn 0.2s cubic-bezier(0.16, 1, 0.3, 1)'
            }}>
              <div style={{ borderLeft: '3.5px solid #FF6A39', paddingLeft: 12, minWidth: 0, flex: 1 }}>
                <div style={{ fontSize: 11, fontWeight: 700, color: '#FF6A39', marginBottom: 2 }}>
                  Replying to {replyingTo.sender_id === myId ? 'yourself' : (otherUser?.full_name || 'Someone')}
                </div>
                <div style={{ fontSize: 12, color: '#6B7280', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>
                  {isStickerMsg(parsed.text) ? '🖼️ Sticker' : parsed.text}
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

        {/* Sticker / GIF Picker popover */}
        {showStickerPicker && (
          <div style={{
            position: 'absolute',
            bottom: 80,
            left: 12,
            right: 12,
            background: 'white',
            borderRadius: 24,
            border: '1px solid rgba(255, 106, 57, 0.15)',
            boxShadow: '0 10px 40px rgba(0, 0, 0, 0.15)',
            padding: '16px 16px 12px',
            zIndex: 1000,
            animation: 'msgIn 0.25s cubic-bezier(0.16, 1, 0.3, 1)'
          }}>
            {/* Header and Close button */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 14 }}>
              {/* Tab Selector buttons */}
              <div style={{ display: 'flex', gap: 6, background: '#F3F4F6', borderRadius: 99, padding: 3 }}>
                <button 
                  onClick={() => setActivePickerTab('stickers')}
                  style={{
                    background: activePickerTab === 'stickers' ? 'white' : 'transparent',
                    border: 'none',
                    borderRadius: 99,
                    padding: '6px 16px',
                    fontSize: 12,
                    fontWeight: 700,
                    color: activePickerTab === 'stickers' ? '#FF6A39' : '#6B7280',
                    cursor: 'pointer',
                    boxShadow: activePickerTab === 'stickers' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
                    transition: 'all 0.2s'
                  }}
                >
                  Peach Stickers
                </button>
                <button 
                  onClick={() => setActivePickerTab('gifs')}
                  style={{
                    background: activePickerTab === 'gifs' ? 'white' : 'transparent',
                    border: 'none',
                    borderRadius: 99,
                    padding: '6px 16px',
                    fontSize: 12,
                    fontWeight: 700,
                    color: activePickerTab === 'gifs' ? '#FF6A39' : '#6B7280',
                    cursor: 'pointer',
                    boxShadow: activePickerTab === 'gifs' ? '0 2px 6px rgba(0,0,0,0.06)' : 'none',
                    transition: 'all 0.2s'
                  }}
                >
                  GIPHY GIFs
                </button>
              </div>
              <button onClick={() => setShowStickerPicker(false)} style={{ background: 'none', border: 'none', color: '#9CA3AF', cursor: 'pointer', fontSize: 18, fontWeight: 300, display: 'flex', alignItems: 'center' }}>✕</button>
            </div>

            {/* GIFs Search Input */}
            {activePickerTab === 'gifs' && (
              <div style={{ marginBottom: 12 }}>
                <input 
                  type="text" 
                  value={gifQuery}
                  onChange={(e) => setGifQuery(e.target.value)}
                  placeholder="🔍 Search animated GIFs..."
                  style={{
                    width: '100%',
                    background: '#F3F4F6',
                    border: '1.5px solid transparent',
                    borderRadius: 12,
                    padding: '9px 12px',
                    fontSize: 13,
                    color: '#374151',
                    outline: 'none',
                    boxSizing: 'border-box',
                    transition: 'all 0.2s',
                    fontFamily: 'Inter, sans-serif'
                  }}
                  onFocus={(e) => e.target.style.borderColor = 'rgba(255,106,57,0.3)'}
                  onBlur={(e) => e.target.style.borderColor = 'transparent'}
                />
              </div>
            )}

            {/* Display grid */}
            {activePickerTab === 'stickers' ? (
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
                      border: '1px solid #F3F4F6',
                      borderRadius: 16,
                      padding: 6,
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
            ) : (
              <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, maxHeight: 220, overflowY: 'auto' }}>
                {gifsLoading && gifs.length === 0 ? (
                  <div style={{ gridColumn: 'span 3', textAlign: 'center', padding: '40px 0', fontSize: 13, color: '#9CA3AF' }}>Loading GIFs...</div>
                ) : gifs.length === 0 ? (
                  <div style={{ gridColumn: 'span 3', textAlign: 'center', padding: '40px 0', fontSize: 13, color: '#9CA3AF' }}>No GIFs found</div>
                ) : (
                  gifs.map((gif) => {
                    const url = gif.images.fixed_height.url;
                    return (
                      <button
                        key={gif.id}
                        onClick={() => {
                          sendSticker(url);
                          setShowStickerPicker(false);
                        }}
                        style={{
                          background: '#F3F4F6',
                          border: 'none',
                          borderRadius: 12,
                          padding: 0,
                          cursor: 'pointer',
                          height: 70,
                          overflow: 'hidden',
                          position: 'relative',
                          transition: 'transform 0.1s'
                        }}
                        onMouseEnter={(e) => e.currentTarget.style.transform = 'scale(1.03)'}
                        onMouseLeave={(e) => e.currentTarget.style.transform = 'scale(1)'}
                      >
                        <img 
                          src={gif.images.fixed_height_downsampled.url} 
                          alt="gif" 
                          style={{ width: '100%', height: '100%', objectFit: 'cover' }} 
                        />
                      </button>
                    );
                  })
                )}
              </div>
            )}
          </div>
        )}

        {/* ── Input Bar ── */}
        <div style={{
          flexShrink:0,
          padding:'8px 12px 16px',
          borderTop:'1px solid rgba(28,25,23,0.06)',
          background:'rgba(255,255,255,0.97)',
          backdropFilter:'blur(24px)',
          WebkitBackdropFilter:'blur(24px)',
          display:'flex',
          gap:10,
          alignItems:'flex-end',
          // Safe area for notched phones
          paddingBottom:'max(16px, env(safe-area-inset-bottom))',
        }}>
          {/* Sticker Smile Button */}
          <button
            onClick={() => setShowStickerPicker(!showStickerPicker)}
            style={{
              width: 44,
              height: 44,
              borderRadius: '50%',
              background: showStickerPicker ? '#FFEBE3' : '#F3F4F6',
              border: 'none',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              flexShrink: 0,
              color: showStickerPicker ? '#FF6A39' : '#9CA3AF',
              transition: 'all 0.2s'
            }}
          >
            <Smile size={20} />
          </button>

          <textarea
            id="chat-input"
            ref={inputRef}
            value={newMsg}
            onChange={handleMsgChange}
            onKeyDown={handleKeyDown}
            placeholder="Write something sweet..."
            rows={inputRows}
            style={{
              flex:1,
              background:'#F9F9F9',
              border:'1.5px solid #E5E7EB',
              borderRadius:22,
              padding:'10px 16px',
              color:'#1C1917',
              fontSize:14,
              outline:'none',
              resize:'none',
              fontFamily:'Inter, sans-serif',
              lineHeight:'1.5',
              boxShadow:'inset 0 1px 3px rgba(0,0,0,0.04)',
              maxHeight:96,
              overflowY: inputRows >= 4 ? 'auto' : 'hidden',
            }}
            onFocus={() => { setTimeout(() => scrollToBottom(true), 200); }}
          />
          <button
            className="send-btn"
            onPointerDown={(e) => {
              // Prevent textarea from losing focus = keyboard stays open = NO jump
              e.preventDefault();
              sendMessage();
            }}
            disabled={!newMsg.trim() || sending}
            style={{
              width:44, height:44, borderRadius:'50%',
              background: newMsg.trim() ? 'linear-gradient(135deg, #581C3F, #FF6A39)' : '#F3F4F6',
              border:'none', display:'flex', alignItems:'center', justifyContent:'center',
              cursor: newMsg.trim() ? 'pointer' : 'default', flexShrink:0,
              boxShadow: newMsg.trim() ? '0 4px 15px rgba(255,106,57,0.35)' : 'none',
            }}
          >
            <Send size={16} color={newMsg.trim() ? 'white' : '#9CA3AF'} style={{ transform: 'rotate(0deg)' }} />
          </button>
        </div>

        {/* ── Report Modal ── */}
        {showReportModal && (
          <div style={{ position:'absolute', inset:0, background:'rgba(0,0,0,0.55)', zIndex:99999, display:'flex', alignItems:'center', justifyContent:'center', padding:20 }}>
            <div style={{ background:'white', borderRadius:20, padding:24, maxWidth:400, width:'100%', boxShadow:'0 20px 40px rgba(0,0,0,0.15)' }}>
              <h3 style={{ fontSize:18, fontWeight:700, color:'#111827', marginBottom:6 }}>Report {otherUser?.full_name}</h3>
              <p style={{ fontSize:12, color:'#6B7280', marginBottom:16 }}>Select a reason. This will be reviewed by admin.</p>
              <div style={{ display:'flex', flexDirection:'column', gap:8, marginBottom:16 }}>
                {['Inappropriate behaviour / messages', 'Fake profile / Scam / Spam', 'Harassment or bullying', 'Other'].map(r => (
                  <label key={r} style={{ display:'flex', alignItems:'center', gap:8, fontSize:13, color:'#374151', cursor:'pointer', padding:'8px 12px', borderRadius:8, border:`1px solid ${reportReason===r?'#FF6A39':'#E5E7EB'}`, background: reportReason===r?'#FFF5F2':'none' }}>
                    <input type="radio" name="report_reason" checked={reportReason===r} onChange={()=>setReportReason(r)} style={{ accentColor:'#FF6A39' }}/> {r}
                  </label>
                ))}
              </div>
              <textarea placeholder="More details (optional)..." value={reportDetails} onChange={e=>setReportDetails(e.target.value)} style={{ width:'100%', height:80, border:'1px solid #E5E7EB', borderRadius:10, padding:'10px 12px', fontSize:13, outline:'none', resize:'none', marginBottom:20, boxSizing:'border-box' }}/>
              <div style={{ display:'flex', gap:10 }}>
                <button onClick={()=>setShowReportModal(false)} style={{ flex:1, background:'#F3F4F6', border:'none', borderRadius:10, padding:12, fontSize:13, fontWeight:600, color:'#4B5563', cursor:'pointer' }}>Cancel</button>
                <button onClick={handleReportSubmit} disabled={!reportReason} style={{ flex:2, background:'linear-gradient(135deg,#581C3F,#FF6A39)', border:'none', borderRadius:10, padding:12, fontSize:13, fontWeight:700, color:'white', cursor:reportReason?'pointer':'default', opacity:reportReason?1:0.6 }}>Submit & Unmatch</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
