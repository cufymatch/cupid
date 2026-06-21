'use client';
import { useEffect, useState, useRef } from 'react';
import { useRouter, useParams } from 'next/navigation';
import { supabase } from '@/lib/supabase';
import { ArrowLeft, Send, Heart, MapPin, Sparkles, MoreVertical, ShieldAlert, UserX } from 'lucide-react';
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
  const bottomRef = useRef<HTMLDivElement>(null);

  // Unmatch / Report UI states
  const [showMenu, setShowMenu] = useState(false);
  const [showReportModal, setShowReportModal] = useState(false);
  const [reportReason, setReportReason] = useState('');
  const [reportDetails, setReportDetails] = useState('');

  const handleUnmatch = async () => {
    if (!otherUser) return;
    if (!window.confirm(`Are you sure you want to unmatch with ${otherUser.full_name}?`)) return;
    try {
      const res = await fetch('/api/unmatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId, myId, otherId: otherUser.id })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to unmatch');

      toast.success('Unmatched successfully.');
      router.push('/matches');
    } catch (err: any) {
      toast.error('Failed to unmatch: ' + err.message);
    }
  };

  const handleReportSubmit = async () => {
    if (!reportReason || !otherUser) return;
    try {
      const { error: reportErr } = await supabase
        .from('reports')
        .insert({
          reporter_id: myId,
          reported_id: otherUser.id,
          reason: reportReason,
          details: reportDetails
        });
      if (reportErr) throw reportErr;

      // Auto-unmatch as well
      const res = await fetch('/api/unmatch', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ matchId, myId, otherId: otherUser.id })
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'Failed to unmatch after reporting');

      toast.success('User reported successfully.');
      setShowReportModal(false);
      router.push('/matches');
    } catch (err: any) {
      toast.error('Failed to report: ' + err.message);
    }
  };

  useEffect(() => {
    const init = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) { router.push('/login'); return; }
      setMyId(user.id);

      const { data: me } = await supabase.from('profiles').select('*').eq('id', user.id).single();
      if (!me) { router.push('/signup'); return; }
      if (me.status === 'expired' || (me.status === 'approved' && me.expires_at && new Date(me.expires_at) < new Date())) {
        router.push('/payment');
        return;
      }
      if (me.status !== 'approved') { router.push('/pending'); return; }

      const { data: match, error: matchError } = await supabase
        .from('matches')
        .select('*')
        .eq('id', matchId)
        .single();
      if (matchError || !match) {
        console.error('Match load error:', matchError);
        router.push('/matches');
        return;
      }

      const otherId = match.user1_id === user.id ? match.user2_id : match.user1_id;
      const { data: otherProfile, error: profileError } = await supabase
        .from('profiles')
        .select('id, full_name, photos, city, occupation')
        .eq('id', otherId)
        .single();

      if (profileError || !otherProfile) {
        console.error('Profile load error:', profileError);
        router.push('/matches');
        return;
      }
      setOtherUser(otherProfile);

      const { data: msgs } = await supabase
        .from('messages')
        .select('*')
        .eq('match_id', matchId)
        .order('created_at', { ascending: true });
      setMessages(msgs || []);
      setLoading(false);

      // Mark as read
      await supabase.from('messages').update({ read: true }).eq('match_id', matchId).neq('sender_id', user.id);
    };
    init();
  }, [matchId]);

  useEffect(() => {
    // 1. Listen for new messages in real-time
    const msgChannel = supabase
      .channel(`chat_messages:${matchId}`)
      .on(
        'postgres_changes',
        { event: 'INSERT', schema: 'public', table: 'messages', filter: `match_id=eq.${matchId}` },
        (payload) => {
          setMessages(prev => [...prev, payload.new]);
        }
      )
      .subscribe();

    // 2. Listen for match deletion (unmatching) in real-time
    const matchChannel = supabase
      .channel(`chat_match:${matchId}`)
      .on(
        'postgres_changes',
        { event: 'DELETE', schema: 'public', table: 'matches', filter: `id=eq.${matchId}` },
        () => {
          toast.error('This connection is no longer active.');
          router.push('/matches');
        }
      )
      .subscribe();

    return () => {
      supabase.removeChannel(msgChannel);
      supabase.removeChannel(matchChannel);
    };
  }, [matchId]);

  useEffect(() => {
    let presenceChannel: any;

    const setupPresence = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      presenceChannel = supabase.channel('online-users', {
        config: {
          presence: {
            key: user.id,
          },
        },
      });

      presenceChannel.on('presence', { event: 'sync' }, () => {
        const state = presenceChannel.presenceState();
        setOnlineUsers(Object.keys(state));
      });

      presenceChannel.subscribe(async (status: string) => {
        if (status === 'SUBSCRIBED') {
          await presenceChannel.track({ online_at: new Date().toISOString() });
        }
      });
    };

    setupPresence();

    return () => {
      if (presenceChannel) {
        supabase.removeChannel(presenceChannel);
      }
    };
  }, []);

  useEffect(() => {
    bottomRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = async () => {
    if (!newMsg.trim() || sending) return;
    setSending(true);
    const content = newMsg.trim();
    setNewMsg('');

    // Pre-flight check: ensure match still exists in the database
    const { data: match } = await supabase
      .from('matches')
      .select('id')
      .eq('id', matchId)
      .maybeSingle();

    if (!match) {
      toast.error('This match is no longer active.');
      router.push('/matches');
      setSending(false);
      return;
    }

    await supabase.from('messages').insert({ match_id: matchId, sender_id: myId, content, read: false });
    setSending(false);
  };

  const handleKeyDown = (e: React.KeyboardEvent) => {
    if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); }
  };

  const formatTime = (ts: string) => new Date(ts).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit' });
  const isOnline = otherUser && onlineUsers.includes(otherUser.id);

  const BG = `
    @keyframes meshMove{0%{background-position:0% 50%}50%{background-position:100% 50%}100%{background-position:0% 50%}}
    @keyframes msgIn {
      from { opacity: 0; transform: translateY(10px); }
      to { opacity: 1; transform: translateY(0); }
    }
    .mesh-bg{
      background:radial-gradient(ellipse at 0% 0%,#ffd6e8 0%,transparent 55%),
                 radial-gradient(ellipse at 100% 0%,#ffe5c8 0%,transparent 50%),
                 radial-gradient(ellipse at 50% 100%,#f0d6ff 0%,transparent 55%),
                 radial-gradient(ellipse at 100% 100%,#ffc8b8 0%,transparent 50%),
                 #FDF8F5;
      background-size:200% 200%;
      animation:meshMove 14s ease-in-out infinite;
    }
    .msg-bubble {
      animation: msgIn 0.3s cubic-bezier(0.16, 1, 0.3, 1) both;
    }
  `;

  return (
    <div className="mesh-bg" style={{ height: '100vh', display: 'flex', flexDirection: 'column', fontFamily: 'Inter, sans-serif' }}>
      <style>{BG}</style>

      {/* Header */}
      <div style={{ background: 'rgba(255,255,255,0.75)', backdropFilter: 'blur(20px)', borderBottom: '1px solid rgba(28,25,23,0.07)', padding: '12px 20px', display: 'flex', alignItems: 'center', gap: 14, position: 'sticky', top: 0, zIndex: 10 }}>
        <button onClick={() => router.push('/matches')} style={{ background: 'white', border: '1px solid #E5E7EB', cursor: 'pointer', color: '#6B7280', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 38, height: 38, borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.03)', transition: 'all 0.15s' }}
          onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(255,106,57,0.3)'; e.currentTarget.style.color = '#FF6A39'; }}
          onMouseLeave={e => { e.currentTarget.style.borderColor = '#E5E7EB'; e.currentTarget.style.color = '#6B7280'; }}>
          <ArrowLeft size={18} />
        </button>
        <div 
          onClick={() => { if (otherUser?.id) router.push(`/profile/${otherUser.id}`); }} 
          style={{ display: 'flex', alignItems: 'center', gap: 14, flex: 1, cursor: 'pointer' }}
        >
          <img src={otherUser?.photos?.[0] || 'https://images.unsplash.com/photo-1535713875002-d1d0cf377fde?w=100&q=80'} alt="" style={{ width: 44, height: 44, borderRadius: '50%', objectFit: 'cover', border: '2px solid #FF6A39', boxShadow: '0 2px 10px rgba(255,106,57,0.15)', transition: 'transform 0.2s' }} onMouseEnter={e => e.currentTarget.style.transform = 'scale(1.05)'} onMouseLeave={e => e.currentTarget.style.transform = 'none'} />
          <div>
            <p style={{ fontSize: 16, fontWeight: 700, color: '#111827', margin: 0 }} onMouseEnter={e => e.currentTarget.style.color = '#FF6A39'} onMouseLeave={e => e.currentTarget.style.color = '#111827'}>{otherUser?.full_name}</p>
            <div style={{ display: 'flex', alignItems: 'center', gap: 5, marginTop: 2 }}>
              <div style={{ width: 7, height: 7, borderRadius: '50%', background: isOnline ? '#22C55E' : '#9CA3AF' }} />
              <span style={{ fontSize: 11, color: '#6B7280', fontWeight: 500 }}>{isOnline ? 'Active now' : 'Offline'}</span>
            </div>
          </div>
        </div>
        <div style={{ position: 'relative' }}>
          <button onClick={() => setShowMenu(!showMenu)} style={{ background: 'white', border: '1px solid #E5E7EB', cursor: 'pointer', color: '#6B7280', display: 'flex', alignItems: 'center', justifyContent: 'center', width: 38, height: 38, borderRadius: 12, boxShadow: '0 2px 8px rgba(0,0,0,0.03)', transition: 'all 0.15s' }}
            onMouseEnter={e => { e.currentTarget.style.borderColor = 'rgba(255,106,57,0.3)'; e.currentTarget.style.color = '#FF6A39'; }}
            onMouseLeave={e => { e.currentTarget.style.borderColor = '#E5E7EB'; e.currentTarget.style.color = '#6B7280'; }}>
            <MoreVertical size={18} />
          </button>
          {showMenu && (
            <div style={{ position: 'absolute', right: 0, top: 44, background: 'white', borderRadius: 12, border: '1px solid rgba(28,25,23,0.08)', boxShadow: '0 8px 30px rgba(0,0,0,0.1)', padding: 6, zIndex: 100, minWidth: 150 }}>
              <button onClick={() => { setShowMenu(false); handleUnmatch(); }} style={{ width: '100%', border: 'none', background: 'none', textAlign: 'left', padding: '10px 14px', borderRadius: 8, fontSize: 13, color: '#374151', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}
                onMouseEnter={e => e.currentTarget.style.background = '#F3F4F6'}
                onMouseLeave={e => e.currentTarget.style.background = 'none'}>
                <UserX size={15} color="#DC2626" /> Unmatch
              </button>
              <button onClick={() => { setShowMenu(false); setShowReportModal(true); }} style={{ width: '100%', border: 'none', background: 'none', textAlign: 'left', padding: '10px 14px', borderRadius: 8, fontSize: 13, color: '#DC2626', cursor: 'pointer', display: 'flex', alignItems: 'center', gap: 8 }}
                onMouseEnter={e => e.currentTarget.style.background = '#FFF5F5'}
                onMouseLeave={e => e.currentTarget.style.background = 'none'}>
                <ShieldAlert size={15} color="#DC2626" /> Report User
              </button>
            </div>
          )}
        </div>
      </div>

      {/* Messages Viewport */}
      <div style={{ flex: 1, overflowY: 'auto', padding: '24px 20px', display: 'flex', flexDirection: 'column', gap: 14 }}>
        
        {/* Match banner */}
        {messages.length === 0 && !loading && (
          <div style={{ textAlign: 'center', padding: '36px 20px', background: 'rgba(255,255,255,0.65)', backdropFilter: 'blur(10px)', borderRadius: 24, border: '1px solid rgba(255,106,57,0.12)', boxShadow: '0 4px 20px rgba(0,0,0,0.03)', maxWidth: 440, margin: '20px auto 30px', animation: 'msgIn 0.5s ease' }}>
            <div style={{ fontSize: 44, marginBottom: 12, animation: 'bounce 2s infinite' }}>💕</div>
            <h3 style={{ fontFamily: 'Georgia, serif', fontSize: 20, fontWeight: 700, color: '#111827', margin: '0 0 6px 0', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 6 }}>
              It's a Connection! <Sparkles size={16} color="#FF6A39" fill="#FF6A39" />
            </h3>
            <p style={{ fontSize: 13, color: '#6B7280', margin: '0 0 16px 0' }}>You and {otherUser?.full_name} are ready to talk.</p>
            {otherUser?.city && (
              <span style={{ display: 'inline-flex', alignItems: 'center', gap: 4, background: '#FDF8F5', border: '1px solid rgba(255,106,57,0.15)', borderRadius: 20, padding: '4px 12px', fontSize: 12, color: '#FF6A39', fontWeight: 600 }}>
                <MapPin size={12} /> {otherUser.city}
              </span>
            )}
          </div>
        )}

        {messages.map((msg) => {
          const isMe = msg.sender_id === myId;
          return (
            <div key={msg.id} className="msg-bubble" style={{ display: 'flex', flexDirection: 'column', alignItems: isMe ? 'flex-end' : 'flex-start', maxWidth: '80%', alignSelf: isMe ? 'flex-end' : 'flex-start' }}>
              <div style={{
                padding: '12px 18px',
                fontSize: 14,
                lineHeight: 1.5,
                borderRadius: isMe ? '20px 20px 4px 20px' : '20px 20px 20px 4px',
                background: isMe ? 'linear-gradient(135deg, #581C3F, #FF6A39)' : 'white',
                color: isMe ? 'white' : '#374151',
                boxShadow: '0 2px 10px rgba(0,0,0,0.03)',
                border: isMe ? 'none' : '1px solid rgba(28,25,23,0.06)',
                wordBreak: 'break-word',
              }}>
                {msg.content}
              </div>
              <span style={{ fontSize: 9, color: '#9CA3AF', marginTop: 4, marginLeft: 4, marginRight: 4, fontWeight: 500 }}>
                {formatTime(msg.created_at)}
              </span>
            </div>
          );
        })}
        <div ref={bottomRef} />
      </div>

      {/* Input */}
      <div style={{ padding: '16px 20px', borderTop: '1px solid rgba(28,25,23,0.06)', background: 'rgba(255,255,255,0.75)', backdropFilter: 'blur(20px)', display: 'flex', gap: 12, alignItems: 'flex-end' }}>
        <textarea 
          value={newMsg} 
          onChange={e => setNewMsg(e.target.value)} 
          onKeyDown={handleKeyDown}
          placeholder="Write something sweet..." 
          rows={1}
          style={{ 
            flex: 1, 
            background: 'white', 
            border: '1px solid #E5E7EB', 
            borderRadius: 20, 
            padding: '12px 16px', 
            color: '#1C1917', 
            fontSize: 14, 
            outline: 'none', 
            resize: 'none', 
            fontFamily: 'Inter, sans-serif', 
            maxHeight: 120, 
            transition: 'all 0.2s',
            boxShadow: '0 2px 8px rgba(0,0,0,0.02)',
          }}
          onFocus={e => { e.target.style.borderColor = '#FF6A39'; e.target.style.boxShadow = '0 0 0 3px rgba(255,106,57,0.12)'; }}
          onBlur={e => { e.target.style.borderColor = '#E5E7EB'; e.target.style.boxShadow = '0 2px 8px rgba(0,0,0,0.02)'; }}
        />
        <button 
          onClick={sendMessage} 
          disabled={!newMsg.trim() || sending}
          style={{ 
            width: 44, 
            height: 44, 
            borderRadius: '50%', 
            background: newMsg.trim() ? 'linear-gradient(135deg, #581C3F, #FF6A39)' : '#F3F4F6', 
            border: 'none', 
            display: 'flex', 
            alignItems: 'center', 
            justifyContent: 'center', 
            cursor: newMsg.trim() ? 'pointer' : 'not-allowed', 
            transition: 'all 0.2s', 
            flexShrink: 0, 
            boxShadow: newMsg.trim() ? '0 4px 15px rgba(255,106,57,0.35)' : 'none' 
          }}
          onMouseEnter={e => { if (newMsg.trim()) e.currentTarget.style.transform = 'scale(1.05)'; }}
          onMouseLeave={e => { e.currentTarget.style.transform = 'none'; }}
        >
          <Send size={16} color={newMsg.trim() ? 'white' : '#9CA3AF'} />
        </button>
      </div>
      {/* Report Modal */}
      {showReportModal && (
        <div style={{ position: 'fixed', inset: 0, background: 'rgba(0,0,0,0.5)', zIndex: 99999, display: 'flex', alignItems: 'center', justifyContent: 'center', padding: 20 }}>
          <div style={{ background: 'white', borderRadius: 20, padding: 24, maxWidth: 400, width: '100%', boxShadow: '0 20px 40px rgba(0,0,0,0.15)' }}>
            <h3 style={{ fontSize: 18, fontWeight: 700, color: '#111827', marginBottom: 6 }}>Report {otherUser?.full_name}</h3>
            <p style={{ fontSize: 12, color: '#6B7280', marginBottom: 16 }}>Please select a reason for reporting. This will be reviewed by the admin.</p>
            
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, marginBottom: 16 }}>
              {['Inappropriate behaviour / messages', 'Fake profile / Scam / Spam', 'Harassment or bullying', 'Other'].map(r => (
                <label key={r} style={{ display: 'flex', alignItems: 'center', gap: 8, fontSize: 13, color: '#374151', cursor: 'pointer', padding: '8px 12px', borderRadius: 8, border: '1px solid #E5E7EB', background: reportReason === r ? '#FFF5F2' : 'none', borderColor: reportReason === r ? '#FF6A39' : '#E5E7EB' }}>
                  <input type="radio" name="report_reason" checked={reportReason === r} onChange={() => setReportReason(r)} style={{ accentColor: '#FF6A39' }} />
                  {r}
                </label>
              ))}
            </div>

            <textarea
              placeholder="Provide more details (optional)..."
              value={reportDetails}
              onChange={e => setReportDetails(e.target.value)}
              style={{ width: '100%', height: 80, border: '1px solid #E5E7EB', borderRadius: 10, padding: '10px 12px', fontSize: 13, outline: 'none', resize: 'none', marginBottom: 20, boxSizing: 'border-box' }}
            />

            <div style={{ display: 'flex', gap: 10 }}>
              <button onClick={() => setShowReportModal(false)} style={{ flex: 1, background: '#F3F4F6', border: 'none', borderRadius: 10, padding: 12, fontSize: 13, fontWeight: 600, color: '#4B5563', cursor: 'pointer' }}>Cancel</button>
              <button onClick={handleReportSubmit} disabled={!reportReason} style={{ flex: 2, background: 'linear-gradient(135deg,#581C3F,#FF6A39)', border: 'none', borderRadius: 10, padding: 12, fontSize: 13, fontWeight: 700, color: 'white', cursor: reportReason ? 'pointer' : 'default', opacity: reportReason ? 1 : 0.6 }}>Submit & Unmatch</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
