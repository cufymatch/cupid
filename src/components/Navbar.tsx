'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Heart, Search, MessageCircle, User, LogOut, Menu, X } from 'lucide-react';
import { supabase } from '@/lib/supabase';

import ThemeColor from '@/components/ThemeColor';

type NavProps = { active?: 'browse' | 'matches' | 'profile' };

export default function Navbar({ active }: NavProps) {
  const router = useRouter();
  const [isOpen, setIsOpen] = useState(false);
  const [hasNotification, setHasNotification] = useState(false);

  useEffect(() => {
    let msgSub: any;
    let likeSub: any;
    let presenceChannel: any;

    const setupNotificationsAndPresence = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Track presence
      presenceChannel = supabase.channel('online-users', {
        config: {
          presence: {
            key: user.id,
          },
        },
      });

      presenceChannel.subscribe(async (status: string) => {
        if (status === 'SUBSCRIBED') {
          await presenceChannel.track({ online_at: new Date().toISOString() });
        }
      });

      // Check notifications function
      const checkNotifications = async () => {
        try {
          const [unreadRes, likesRes, matchesRes] = await Promise.all([
            supabase
              .from('messages')
              .select('id', { count: 'exact', head: true })
              .neq('sender_id', user.id)
              .eq('read', false),
            supabase
              .from('likes')
              .select('from_user_id')
              .eq('to_user_id', user.id),
            supabase
              .from('matches')
              .select('user1_id, user2_id')
              .or(`user1_id.eq.${user.id},user2_id.eq.${user.id}`)
          ]);

          const unreadMsgs = unreadRes.count || 0;
          const incomingLikes = likesRes.data || [];
          const matches = matchesRes.data || [];

          const matchedIds = new Set(
            matches.map((m: any) => m.user1_id === user.id ? m.user2_id : m.user1_id)
          );

          const pendingLikesCount = incomingLikes.filter(
            (l: any) => !matchedIds.has(l.from_user_id)
          ).length;

          setHasNotification(unreadMsgs > 0 || pendingLikesCount > 0);
        } catch (e) {
          console.error("Error checking notifications:", e);
        }
      };

      await checkNotifications();

      // Subscribe to real-time message changes
      msgSub = supabase
        .channel('nav-messages')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'messages' },
          () => {
            checkNotifications();
          }
        )
        .subscribe();

      // Subscribe to real-time likes changes
      likeSub = supabase
        .channel('nav-likes')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'likes' },
          () => {
            checkNotifications();
          }
        )
        .subscribe();
    };

    setupNotificationsAndPresence();

    return () => {
      if (msgSub) supabase.removeChannel(msgSub);
      if (likeSub) supabase.removeChannel(likeSub);
      if (presenceChannel) supabase.removeChannel(presenceChannel);
    };
  }, []);

  const signOut = async () => {
    try {
      if (typeof window !== 'undefined' && (window as any)?.CupidNativeBridge?.onLogout) {
        (window as any).CupidNativeBridge.onLogout();
      }
    } catch (e) {}
    await supabase.auth.signOut();
    router.push('/');
  };

  const NAV_ITEMS = [
    { key: 'browse',  label: 'Discover', icon: Search,        href: '/browse' },
    { key: 'matches', label: 'Matches',  icon: MessageCircle, href: '/matches' },
    { key: 'profile', label: 'Profile',  icon: User,          href: '/my-profile' },
  ];

  const styleTag = `
    .nav-desktop-links { display: flex; gap: 4px; }
    .nav-desktop-logout { display: flex; align-items: center; gap: 6px; }
    .nav-mobile-btn { display: none; }
    .app-bottom-nav { display: none; }
    .app-top-brand { display: none; }
    
    /* Universal Mobile View (<=768px): Show Bottom Nav Bar on all mobile devices/browsers */
    @media (max-width: 768px) {
      .nav-desktop-links, .nav-desktop-logout { display: none !important; }
      .nav-mobile-btn {
        display: flex; align-items: center; justify-content: center;
        width: 38px; height: 38px; border-radius: 12px;
        background: white; border: 1px solid rgba(28,25,23,0.1); color: #6B7280;
        cursor: pointer; transition: all 0.15s;
      }
      .app-bottom-nav {
        display: flex !important;
        position: fixed; bottom: 0; left: 0; right: 0; z-index: 999999;
        background: rgba(255,255,255,0.95);
        backdrop-filter: blur(28px);
        -webkit-backdrop-filter: blur(28px);
        border-top: 1px solid rgba(28,25,23,0.08);
        padding: 8px 24px calc(14px + env(safe-area-inset-bottom, 0px));
        justify-content: space-around;
        align-items: center;
        box-shadow: 0 -4px 24px rgba(0,0,0,0.06);
      }
    }
  `;

  return (
    <>
      <ThemeColor color="#FCFBF7" />
      <style>{styleTag}</style>
      
      {/* ─── Top Navbar (Hidden in PWA) ─── */}
      <nav className="top-navbar-container" style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
        background: 'rgba(253,248,245,0.92)', backdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(28,25,23,0.07)',
        padding: '0 20px', height: 64,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        boxShadow: '0 1px 12px rgba(28,25,23,0.04)',
      }}>
        {/* Logo */}
        <Link href="/browse" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 9 }}>
          <img src="/logo.png" alt="Cupid Logo" style={{ width: 36, height: 36, borderRadius: 10, objectFit: 'contain' }} />
          <span style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: 20, fontWeight: 800, color: '#1C1917', letterSpacing: '-0.02em' }}>Cupid</span>
        </Link>

        {/* Desktop Nav links */}
        <div className="nav-desktop-links">
          {NAV_ITEMS.map(({ key, label, icon: Icon, href }) => (
            <Link key={key} href={href} style={{
              textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 6,
              padding: '8px 18px', borderRadius: 10,
              background: active === key ? 'rgba(255,106,57,0.1)' : 'transparent',
              color: active === key ? '#FF6A39' : '#6B7280',
              fontSize: 14, fontWeight: 600,
              border: active === key ? '1px solid rgba(255,106,57,0.2)' : '1px solid transparent',
              transition: 'all 0.18s',
            }}>
              <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon size={16} />
                {key === 'matches' && hasNotification && (
                  <span style={{
                    position: 'absolute',
                    top: -2,
                    right: -2,
                    width: 7,
                    height: 7,
                    borderRadius: '50%',
                    background: '#EF4444',
                    border: '1.5px solid white'
                  }} />
                )}
              </div>
              <span>{label}</span>
            </Link>
          ))}
        </div>

        {/* Desktop Logout */}
        <div className="nav-desktop-logout">
          <button onClick={signOut} style={{
            background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: 10,
            padding: '8px 16px', color: '#6B7280', cursor: 'pointer',
            display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 500,
            transition: 'all 0.18s',
          }}
            onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = '#FF6A39'; (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(255,106,57,0.3)'; }}
            onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = '#6B7280'; (e.currentTarget as HTMLButtonElement).style.borderColor = '#E5E7EB'; }}>
            <LogOut size={14} /> Logout
          </button>
        </div>

        {/* Mobile menu trigger */}
        <button className="nav-mobile-btn" onClick={() => setIsOpen(!isOpen)} style={{ position: 'relative' }}>
          {isOpen ? <X size={20} /> : <Menu size={20} />}
          {!isOpen && hasNotification && (
            <span style={{
              position: 'absolute',
              top: 5,
              right: 5,
              width: 8,
              height: 8,
              borderRadius: '50%',
              background: '#EF4444',
              border: '1.5px solid white'
            }} />
          )}
        </button>
      </nav>

      {/* Mobile Dropdown menu */}
      {isOpen && (
        <div style={{
          position: 'fixed', top: 64, left: 0, right: 0, zIndex: 99,
          background: 'rgba(253,248,245,0.98)', backdropFilter: 'blur(20px)',
          borderBottom: '1px solid rgba(28,25,23,0.07)',
          padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 10,
          boxShadow: '0 8px 30px rgba(0,0,0,0.08)',
          animation: 'fadeIn 0.2s ease-out'
        }}>
          {NAV_ITEMS.map(({ key, label, icon: Icon, href }) => (
            <Link key={key} href={href} onClick={() => setIsOpen(false)} style={{
              textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 10,
              padding: '12px 16px', borderRadius: 12,
              background: active === key ? 'rgba(255,106,57,0.1)' : 'white',
              color: active === key ? '#FF6A39' : '#374151',
              fontSize: 15, fontWeight: 600,
              border: active === key ? '1px solid rgba(255,106,57,0.2)' : '1px solid rgba(28,25,23,0.05)',
              transition: 'all 0.15s',
            }}>
              <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                <Icon size={18} />
                {key === 'matches' && hasNotification && (
                  <span style={{
                    position: 'absolute',
                    top: -2,
                    right: -2,
                    width: 8,
                    height: 8,
                    borderRadius: '50%',
                    background: '#EF4444',
                    border: '1.5px solid white'
                  }} />
                )}
              </div>
              <span>{label}</span>
            </Link>
          ))}
          <button onClick={() => { setIsOpen(false); signOut(); }} style={{
            display: 'flex', alignItems: 'center', gap: 10, padding: '12px 16px',
            borderRadius: 12, background: '#FFF5F5', border: '1px solid rgba(239,68,68,0.15)',
            color: '#DC2626', fontSize: 15, fontWeight: 600, cursor: 'pointer', textAlign: 'left',
            width: '100%', boxSizing: 'border-box'
          }}>
            <LogOut size={18} />
            <span>Logout</span>
          </button>
        </div>
      )}

      {/* ─── Premium App Top Brand Header (Only visible in PWA mode) ─── */}
      <div className="app-top-brand">
        <img src="/logo.png" alt="Cupid Logo" style={{ width: 32, height: 32, borderRadius: 8, objectFit: 'contain' }} />
        <span style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: 20, fontWeight: 800, color: '#1C1917', letterSpacing: '-0.02em' }}>Cupid</span>
      </div>

      {/* ─── Premium Mobile Bottom Tab Bar (Universal across all mobile views) ─── */}
      <div className="app-bottom-nav">
        {NAV_ITEMS.map(({ key, label, icon: Icon, href }) => {
          const isActive = active === key;
          return (
            <Link key={key} href={href} style={{
              display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
              textDecoration: 'none', color: isActive ? '#FF6A39' : '#8C786E',
              transition: 'all 0.18s ease',
              transform: isActive ? 'scale(1.05)' : 'scale(1)',
              padding: '6px 18px', borderRadius: 16,
              background: isActive ? 'rgba(255,106,57,0.1)' : 'transparent',
            }}>
              <div style={{ position: 'relative' }}>
                <Icon size={22} color={isActive ? '#FF6A39' : '#8C786E'} strokeWidth={isActive ? 2.5 : 2} />
                {key === 'matches' && hasNotification && (
                  <span style={{
                    position: 'absolute', top: -2, right: -2, width: 8, height: 8,
                    borderRadius: '50%', background: '#EF4444', border: '2px solid white'
                  }} />
                )}
              </div>
              <span style={{ fontSize: 11, fontWeight: isActive ? 800 : 600, color: isActive ? '#FF6A39' : '#8C786E', letterSpacing: '-0.01em' }}>{label}</span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
