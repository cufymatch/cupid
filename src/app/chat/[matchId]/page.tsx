'use client';
import { useEffect, useState, useRef, useCallback } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { ArrowLeft, Send, MapPin, Sparkles, MoreVertical, ShieldAlert, UserX } from 'lucide-react';
import toast from 'react-hot-toast';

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
  const msgAreaRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLTextAreaElement>(null);
  const [showMenu, setShowMenu] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');
  const [viewportHeight, setViewportHeight] = useState('100vh');

  // Scroll to bottom of the messages div - directly set scrollTop, no scrollIntoView jank
  // MUST be defined before any useEffect that references it to avoid TDZ crash
  const scrollToBottom = useCallback((instant = false) => {
    const el = msgAreaRef.current;
    if (!el) return;
    if (instant) {
      el.scrollTop = el.scrollHeight;
    } else {
      const dist = el.scrollHeight - el.scrollTop - el.clientHeight;
      if (dist < 300) el.scrollTop = el.scrollHeight;
    }
  }, []);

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

  useEffect(() => {
    const init = async () => {
      try {
        // 1. Instantly load cached profile details if the user navigated from matches page
        let cachedOtherUser = null;
        if (typeof window !== 'undefined') {
          try {
            const cached = sessionStorage.getItem('cupid_matches_data');
            if (cached) {
              const { matches: cachedMatches } = JSON.parse(cached);
              const foundMatch = cachedMatches?.find((m: any) => m.id === matchId);
              if (foundMatch?.other) {
                cachedOtherUser = foundMatch.other;
                setOtherUser(cachedOtherUser);
              }
            }
          } catch (e) {
            console.warn('Failed to parse cached match profiles:', e);
          }
        }

        // 2. Fetch authenticated user session instantly from memory/localStorage cache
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
          router.push('/login');
          return;
        }

        const user = sessionUser;
        setMyId(user.id);

        // 3. Parallel fetch: Me, Messages, and Match details (only if otherUser not cached)
        const queries: Promise<any>[] = [
          supabase.from('profiles').select('id, full_name, status, expires_at').eq('id', user.id).single(),
          supabase.from('messages').select('*').eq('match_id', matchId).order('created_at', { ascending: true })
        ];

        if (!cachedOtherUser) {
          queries.push(supabase.from('matches').select('*').eq('id', matchId).single());
        }

        const results = await Promise.all(queries);
        const meRes = results[0];
        const messagesRes = results[1];
        const matchRes = !cachedOtherUser ? results[2] : null;

        // Handle current user validation
        const me = meRes.data;
        if (!me) {
          router.push('/signup');
          return;
        }
        setMyName(me.full_name || 'Someone');
        if (me.status === 'expired' || (me.status === 'approved' && me.expires_at && new Date(me.expires_at) < new Date())) {
          router.push('/payment');
          return;
        }
        if (me.status !== 'approved') {
          router.push('/pending');
          return;
        }

        // Handle other user profile (if it was not cached)
        if (!cachedOtherUser && matchRes) {
          const match = matchRes.data;
          if (matchRes.error || !match) {
            router.push('/matches');
            return;
          }
          const otherId = match.user1_id === user.id ? match.user2_id : match.user1_id;
          const { data: profile, error: profileError } = await supabase
            .from('profiles')
            .select('id, full_name, photos, city, occupation')
            .eq('id', otherId)
            .single();
          
          if (profileError || !profile) {
            router.push('/matches');
            return;
          }
          cachedOtherUser = profile;
          setOtherUser(profile);
        }

        // Handle messages load
        setMessages(messagesRes.data || []);
        setLoading(false);

        // 4. Background read status update (non-blocking)
        supabase.from('messages').update({ read: true }).eq('match_id', matchId).neq('sender_id', user.id).then();
      } catch (err: any) {
        console.error('Error in chat initialization:', err);
        toast.error('Failed to load conversation.');
        setLoading(false);
      }
    };
    init();
  }, [matchId, router]);

  useEffect(() => {
    const msgChannel = supabase.channel(`chat_messages:${matchId}`)
      .on('postgres_changes', { event: 'INSERT', schema: 'public', table: 'messages', filter: `match_id=eq.${matchId}` }, (payload) => {
        setMessages(prev => {
          // If we already have this message (by real ID or match by content & sender), don't duplicate
          const exists = prev.some(
            m => m.id === payload.new.id ||
            (m.sender_id === payload.new.sender_id && m.content === payload.new.content && m.id.startsWith('temp-'))
          );
          if (exists) {
            // Replace the temp message with the actual message to update ID and timestamp
            return prev.map(m =>
              (m.sender_id === payload.new.sender_id && m.content === payload.new.content && m.id.startsWith('temp-'))
                ? payload.new
                : m
            );
          }
          return [...prev, payload.new];
        });
        setTimeout(() => scrollToBottom(true), 50);
      }).subscribe();
    const matchChannel = supabase.channel(`chat_match:${matchId}`)
      .on('postgres_changes', { event: 'DELETE', schema: 'public', table: 'matches', filter: `id=eq.${matchId}` }, () => {
        toast.error('Connection no longer active.'); router.push('/matches');
      }).subscribe();
    return () => { supabase.removeChannel(msgChannel); supabase.removeChannel(matchChannel); };
  }, [matchId, scrollToBottom]);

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

  useEffect(() => {
    if (typeof window === 'undefined' || !window.visualViewport) return;
    const handleResize = () => {
      const vv = window.visualViewport;
      if (vv) {
        setViewportHeight(`${vv.height}px`);
        scrollToBottom(true);
      }
    };
    window.visualViewport.addEventListener('resize', handleResize);
    handleResize();
    return () => {
      window.visualViewport?.removeEventListener('resize', handleResize);
    };
  }, [scrollToBottom]);

  useEffect(() => {
    if (!loading) scrollToBottom(messages.length <= 1);
  }, [messages, loading, scrollToBottom]);

  const sendMessage = async () => {
    const content = newMsg.trim();
    if (!content || sending) return;
    setSending(true);
    setNewMsg('');
    // Keep keyboard alive: don't blur, refocus
    requestAnimationFrame(() => { inputRef.current?.focus(); });

    // Generate temporary ID and message structure for optimistic update
    const tempId = `temp-${Date.now()}`;
    const tempMsg = {
      id: tempId,
      match_id: matchId,
      sender_id: myId,
      content,
      read: false,
      created_at: new Date().toISOString()
    };

    // Optimistically push the message to state instantly (0ms UI lag!)
    setMessages(prev => [...prev, tempMsg]);
    setTimeout(() => scrollToBottom(true), 50);

    try {
      // Perform database operations
      const { data: match } = await supabase.from('matches').select('id').eq('id', matchId).maybeSingle();
      if (!match) {
        toast.error('Match no longer active.');
        router.push('/matches');
        setMessages(prev => prev.filter(m => m.id !== tempId));
        setSending(false);
        return;
      }

      if (content.length > 2000) {
        toast.error('Message too long (max 2000 characters).');
        setMessages(prev => prev.filter(m => m.id !== tempId));
        setSending(false);
        return;
      }

      const { data: insertedMsg, error: insertError } = await supabase
        .from('messages')
        .insert({ match_id: matchId, sender_id: myId, content, read: false })
        .select()
        .single();

      if (insertError) throw insertError;

      // Replace temporary message with the real one
      setMessages(prev => prev.map(m => m.id === tempId ? insertedMsg : m));
      
      // Trigger push notification to otherUser
      if (otherUser?.id) {
        fetch('/api/push-notify', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            recipientId: otherUser.id,
            type: 'message',
            senderName: myName,
            content: content,
            url: `/chat/${matchId}`
          })
        }).catch(err => console.error('Error triggering message push:', err));
      }
    } catch (err: any) {
      toast.error('Failed to send: ' + err.message);
      // Remove optimistic message if insert failed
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

  const CSS = `
    @keyframes msgIn { from { opacity:0; transform:translateY(6px); } to { opacity:1; transform:translateY(0); } }
    .msg-in { animation: msgIn 0.2s cubic-bezier(0.16,1,0.3,1) both; }
    .chat-msgs { overflow-y: auto; -webkit-overflow-scrolling: touch; overscroll-behavior: contain; }
    .chat-msgs::-webkit-scrollbar { display: none; }
  `;

  return (
    <>
      <style>{CSS}</style>
      {/* Visual viewport height fix prevents any browser layout shift when keyboard is focused */}
      <div style={{
        position: 'fixed',
        top: 0,
        left: 0,
        width: '100%',
        height: viewportHeight,
        display: 'flex',
        flexDirection: 'column',
        fontFamily: 'Inter, sans-serif',
        /* Warm dot-grid wallpaper - pure CSS, no SVG encoding issues */
        background: `
          radial-gradient(circle, rgba(255,106,57,0.12) 1.2px, transparent 1.2px),
          radial-gradient(circle, rgba(88,28,63,0.07) 1px, transparent 1px)
        `,
        backgroundColor: '#FEF0E8',
        backgroundSize: '28px 28px, 56px 56px',
        backgroundPosition: '0 0, 14px 14px',
      }}>

        {/* ── Header ── */}
        <div style={{ flexShrink: 0, background: 'rgba(255,255,255,0.94)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(28,25,23,0.07)', padding: '12px 16px', display: 'flex', alignItems: 'center', gap: 12, zIndex: 10, boxShadow: '0 2px 12px rgba(0,0,0,0.04)' }}>
          <button onClick={() => router.push('/matches')} style={{ flexShrink: 0, background: 'white', border: '1px solid #E5E7EB', cursor: 'pointer', color: '#6B7280', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 38, height: 38, borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.03)' }}>
            <ArrowLeft size={18} />
          </button>
          <div onClick={() => otherUser?.id && router.push(`/profile/${otherUser.id}`)} style={{ display: 'flex', alignItems: 'center', gap: 12, flex: 1, cursor: 'pointer', minWidth: 0 }}>
            <img src={otherUser?.photos?.[0] || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&q=80'} alt="" style={{ width: 42, height: 42, borderRadius: '50%', objectFit: 'cover', border: '2.5px solid #FF6A39', flexShrink: 0, boxShadow: '0 2px 10px rgba(255,106,57,0.2)' }} />
            <div style={{ minWidth: 0 }}>
              <p style={{ fontSize: 15, fontWeight: 700, color: '#111827', margin: 0, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>{otherUser?.full_name}</p>
              <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
                <div style={{ width: 7, height: 7, borderRadius: '50%', background: isOnline ? '#22C55E' : '#9CA3AF', flexShrink: 0 }} />
                <span style={{ fontSize: 11, color: '#6B7280', fontWeight: 500 }}>{isOnline ? 'Active now' : 'Offline'}</span>
              </div>
            </div>
          </div>
          <div style={{ position: 'relative', flexShrink: 0 }}>
            <button onClick={() => setShowMenu(!showMenu)} style={{ background: 'white', border: '1px solid #E5E7EB', cursor: 'pointer', color: '#6B7280', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 38, height: 38, borderRadius: 12 }}>
              <MoreVertical size={18} />
            </button>
            {showMenu && (
              <div style={{ position: 'absolute', right: 0, top: 44, background: 'white', borderRadius: 12, border: '1px solid rgba(28,25,23,0.08)', boxShadow: '0 8px 30px rgba(0,0,0,0.1)', padding: 6, zIndex: 100, minWidth: 160 }}>
                <button onClick={() => { setShowMenu(false); handleUnmatch(); }} style={{ width: '100%', border: 'none', background: 'none', textAlign: 'left', padding: '10px 14px', borderRadius: 8, fontSize: 13, color: '#374151', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <UserX size={15} color="#DC2626" /> Unmatch
                </button>
                <button onClick={() => { setShowMenu(false); setShowReportModal(true); }} style={{ width: '100%', border: 'none', background: 'none', textAlign: 'left', padding: '10px 14px', borderRadius: 8, fontSize: 13, color: '#DC2626', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}>
                  <ShieldAlert size={15} color="#DC2626" /> Report User
                </button>
              </div>
            )}
          </div>
        </div>

        {/* ── Messages Area (flex:1 + overflow scroll, NEVER resizes) ── */}
        <div ref={msgAreaRef} className="chat-msgs" style={{ flex: 1, padding: '16px 14px', display: 'flex', flexDirection: 'column', gap: 6 }}>
          {messages.length === 0 && !loading && (
            <div style={{ textAlign: 'center', padding: '32px 20px', background: 'rgba(255,255,255,0.8)', backdropFilter: 'blur(10px)', borderRadius: 24, border: '1px solid rgba(255,106,57,0.12)', boxShadow: '0 4px 20px rgba(0,0,0,0.04)', maxWidth: 320, margin: '20px auto' }}>
              <div style={{ fontSize: 38, marginBottom: 10 }}>💕</div>
              <h3 style={{ fontFamily: 'Georgia, serif', fontSize: 17, fontWeight: 700, color: '#111827', margin: '0 0 6px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
                It's a Connection! <Sparkles size={15} color="#FF6A39" fill="#FF6A39" />
              </h3>
              <p style={{ fontSize: 13, color: '#6B7280', margin: '0 0 12px 0' }}>You and {otherUser?.full_name} are ready to talk.</p>
              {otherUser?.city && <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#FDF8F5', border: '1px solid rgba(255,106,57,0.15)', borderRadius: 20, padding: '4px 12px', fontSize: 12, color: '#FF6A39', fontWeight: 600 }}><MapPin size={12} /> {otherUser.city}</span>}
            </div>
          )}

          {messages.map((msg, i) => {
            const isMe = msg.sender_id === myId;
            const prevMsg = messages[i - 1];
            const grouped = prevMsg && prevMsg.sender_id === msg.sender_id;
            return (
              <div key={msg.id} className="msg-in" style={{ display: 'flex', flexDirection: 'column', alignItems: isMe ? 'flex-end' : 'flex-start', alignSelf: isMe ? 'flex-end' : 'flex-start', maxWidth: '78%', marginTop: grouped ? 1 : 6 }}>
                <div style={{
                  padding: '10px 14px',
                  fontSize: 14,
                  lineHeight: 1.55,
                  borderRadius: isMe
                    ? (grouped ? '18px 4px 4px 18px' : '18px 4px 18px 18px')
                    : (grouped ? '4px 18px 18px 4px' : '4px 18px 18px 18px'),
                  background: isMe ? 'linear-gradient(135deg, #581C3F, #FF6A39)' : 'white',
                  color: isMe ? 'white' : '#374151',
                  boxShadow: isMe ? '0 2px 12px rgba(255,106,57,0.25)' : '0 2px 8px rgba(0,0,0,0.07)',
                  border: isMe ? 'none' : '1px solid rgba(28,25,23,0.06)',
                  wordBreak: 'break-word',
                }}>
                  {msg.content}
                </div>
                <span style={{ fontSize: 9, color: '#9CA3AF', marginTop: 3, fontWeight: 500 }}>
                  {fmt(msg.created_at)}
                </span>
              </div>
            );
          })}
          {/* Anchor to scroll to — just a zero-height spacer */}
          <div style={{ height: 1, flexShrink: 0 }} />
        </div>

        {/* ── Input Bar (flexShrink:0 keeps it always at bottom above keyboard) ── */}
        <div style={{ flexShrink: 0, padding: '10px 14px 18px', borderTop: '1px solid rgba(28,25,23,0.06)', background: 'rgba(255,255,255,0.95)', backdropFilter: 'blur(20px)', WebkitBackdropFilter: 'blur(20px)', display: 'flex', gap: 10, alignItems: 'flex-end' }}>
          <textarea
            ref={inputRef}
            value={newMsg}
            onChange={e => setNewMsg(e.target.value)}
            onKeyDown={handleKeyDown}
            placeholder="Write something sweet..."
            rows={1}
            style={{
              flex: 1,
              background: '#F9F9F9',
              border: '1.5px solid #E5E7EB',
              borderRadius: 22,
              padding: '10px 16px',
              color: '#1C1917',
              fontSize: 14,
              outline: 'none',
              resize: 'none',
              fontFamily: 'Inter, sans-serif',
              maxHeight: 100,
              lineHeight: 1.5,
              boxShadow: 'inset 0 1px 3px rgba(0,0,0,0.04)',
              transition: 'border-color 0.2s',
            }}
            onFocus={e => { e.target.style.borderColor = '#FF6A39'; scrollToBottom(true); }}
            onBlur={e => { e.target.style.borderColor = '#E5E7EB'; }}
          />
          <button
            onClick={sendMessage}
            disabled={!newMsg.trim() || sending}
            style={{
              width: 44, height: 44, borderRadius: '50%',
              background: newMsg.trim() ? 'linear-gradient(135deg, #581C3F, #FF6A39)' : '#F3F4F6',
              border: 'none', display: 'flex', alignItems: 'center', justifyContent: 'center',
              cursor: newMsg.trim() ? 'pointer' : 'not-allowed', flexShrink: 0,
              boxShadow: newMsg.trim() ? '0 4px 15px rgba(255,106,57,0.35)' : 'none',
              transition: 'all 0.2s',
            }}
          >
            <Send size={16} color={newMsg.trim() ? 'white' : '#9CA3AF'} />
          </button>
        </div>

        {/* ── Report Modal ── */}
        {showReportModal && (
          <div style={{ position: 'absolute', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
            <div style={{ background: 'white', borderRadius: 20, padding: 24, maxWidth: 400, width: '100%', boxShadow: '0 20px 40px rgba(0,0,0,0.15)' }}>
              <h3 style={{ fontSize: 18, fontWeight: 700, color: '#111827', marginBottom: 6 }}>Report {otherUser?.full_name}</h3>
              <p style={{ fontSize: 12, color: '#6B7280', marginBottom: 16 }}>Select a reason. This will be reviewed by admin.</p>
              <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
                {['Inappropriate behaviour / messages', 'Fake profile / Scam / Spam', 'Harassment or bullying', 'Other'].map(r => (
                  <label key={r} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#374151', cursor: 'pointer', padding: '8px 12px', borderRadius: 8, border: `1px solid ${reportReason === r ? '#FF6A39' : '#E5E7EB'}`, background: reportReason === r ? '#FFF5F2' : 'none' }}>
                    <input type="radio" name="report_reason" checked={reportReason === r} onChange={() => setReportReason(r)} style={{ accentColor: '#FF6A39' }} /> {r}
                  </label>
                ))}
              </div>
              <textarea placeholder="More details (optional)..." value={reportDetails} onChange={e => setReportDetails(e.target.value)} style={{ width: '100%', height: 80, border: '1px solid #E5E7EB', borderRadius: 10, padding: '10px 12px', fontSize: 13, outline: 'none', resize: 'none', marginBottom: 20, boxSizing: 'border-box' }} />
              <div style={{ display: 'flex', gap: 10 }}>
                <button onClick={() => setShowReportModal(false)} style={{ flex: 1, background: '#F3F4F6', border: 'none', borderRadius: 10, padding: 12, fontSize: 13, fontWeight: 600, color: '#4B5563', cursor: 'pointer' }}>Cancel</button>
                <button onClick={handleReportSubmit} disabled={!reportReason} style={{ flex: 2, background: 'linear-gradient(135deg,#581C3F,#FF6A39)', border: 'none', borderRadius: 10, padding: 12, fontSize: 13, fontWeight: 700, color: 'white', cursor: reportReason ? 'pointer' : 'default', opacity: reportReason ? 1 : 0.6 }}>Submit & Unmatch</button>
              </div>
            </div>
          </div>
        )}
      </div>
    </>
  );
}
