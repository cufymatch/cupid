'use client';
import { useState, useEffect } from 'react';
import Link from 'next/link';
import { useRouter, usePathname } from 'next/navigation';
import { Heart, MessageCircle, Settings, User, LogOut, SlidersHorizontal, Bell } from 'lucide-react';
import { supabase, clearClientSessionCache, readPersistedCache, writePersistedCache } from '@/lib/supabase';
import { fetchWithSwr } from '@/lib/swrCache';
import ProfilePreviewModal from '@/components/ProfilePreviewModal';
import ThemeColor from '@/components/ThemeColor';
import SmoothImage from '@/components/SmoothImage';

type NavProps = { active?: 'browse' | 'likes' | 'chats' | 'settings' | 'matches' | 'profile' };

export default function Navbar({ active }: NavProps) {
  const router = useRouter();
  const pathname = usePathname();
  const [currentSearch, setCurrentSearch] = useState('');
  const [hasNotification, setHasNotification] = useState(false);
  const [unreadLikesCount, setUnreadLikesCount] = useState(() => {
    const cached = readPersistedCache('cupid_unread_likes');
    return cached ? parseInt(cached, 10) || 0 : 0;
  });
  const [unreadMsgsCount, setUnreadMsgsCount] = useState(() => {
    const cached = readPersistedCache('cupid_unread_msgs');
    return cached ? parseInt(cached, 10) || 0 : 0;
  });
  const [myProfile, setMyProfile] = useState<any>(() => {
    try {
      const cached = readPersistedCache('cupid_nav_profile');
      if (cached) return JSON.parse(cached);
    } catch {}
    return null;
  });
  const [showProfilePreview, setShowProfilePreview] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      setCurrentSearch(window.location.search || '');
    }
  }, [pathname]);

  useEffect(() => {
    if (typeof window === 'undefined') return;
    const syncSearch = () => setCurrentSearch(window.location.search || '');
    const handleMatchTab = (e: any) => {
      if (e?.detail === 'likes') setCurrentSearch('?tab=likes');
      else setCurrentSearch('?tab=matches');
    };
    window.addEventListener('popstate', syncSearch);
    window.addEventListener('cupid-switch-match-tab', handleMatchTab);
    return () => {
      window.removeEventListener('popstate', syncSearch);
      window.removeEventListener('cupid-switch-match-tab', handleMatchTab);
    };
  }, []);

  useEffect(() => {
    // Prefetch all key app routes immediately for 0ms lag-free transitions
    router.prefetch('/browse');
    router.prefetch('/matches');
    router.prefetch('/matches?tab=likes');
    router.prefetch('/matches?tab=matches');
    router.prefetch('/my-profile');
  }, [router]);

  useEffect(() => {
    let msgSub: any;
    let likeSub: any;
    let presenceChannel: any;

    const setupNotificationsAndPresence = async () => {
      const { data: { user } } = await supabase.auth.getUser();
      if (!user) return;

      // Fetch user profile for top avatar and preview (shared SWR cache — deduplicated across tabs)
      try {
        const profile = await fetchWithSwr(
          `me:${user.id}`,
          async () => {
            const { data } = await supabase
              .from('profiles')
              .select('*')
              .eq('id', user.id)
              .maybeSingle();
            return data;
          },
          { staleTimeMs: 60_000 }
        );
        if (profile) {
          setMyProfile(profile);
          writePersistedCache('cupid_nav_profile', JSON.stringify(profile));
        }
      } catch (err) {
        console.error("Error fetching my profile in navbar:", err);
      }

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

      let notifTimer: any = null;
      let lastNotifCheck = 0;

      // Check notifications function
      const checkNotifications = async () => {
        if (typeof document !== 'undefined' && document.visibilityState === 'hidden') return;
        lastNotifCheck = Date.now();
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

          setUnreadMsgsCount(unreadMsgs);
          setUnreadLikesCount(pendingLikesCount);
          writePersistedCache('cupid_unread_likes', pendingLikesCount.toString());
          writePersistedCache('cupid_unread_msgs', unreadMsgs.toString());
          setHasNotification(unreadMsgs > 0 || pendingLikesCount > 0);
        } catch (e) {
          console.error("Error checking notifications:", e);
        }
      };

      const scheduleCheckNotifications = () => {
        const elapsed = Date.now() - lastNotifCheck;
        if (elapsed >= 12000 && !notifTimer) {
          checkNotifications();
          return;
        }
        if (!notifTimer) {
          notifTimer = setTimeout(() => {
            notifTimer = null;
            checkNotifications();
          }, Math.max(1000, 12000 - elapsed));
        }
      };

      await checkNotifications();

      // Subscribe to real-time message changes (throttled 12s to avoid multi-user query storms)
      msgSub = supabase
        .channel('nav-messages')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'messages' },
          (payload: any) => {
            if (payload?.new?.sender_id === user.id) return;
            scheduleCheckNotifications();
          }
        )
        .subscribe();

      // Subscribe only to likes targeting this user
      likeSub = supabase
        .channel('nav-likes')
        .on(
          'postgres_changes',
          { event: '*', schema: 'public', table: 'likes', filter: `to_user_id=eq.${user.id}` },
          () => {
            scheduleCheckNotifications();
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

  const handleOpenPreferences = () => {
    if (typeof window !== 'undefined') {
      if (window.location.pathname === '/browse') {
        window.dispatchEvent(new CustomEvent('open-cupid-preferences'));
      } else {
        router.push('/browse?openPref=true');
      }
    }
  };

  const handleNavClick = (e: React.MouseEvent, key: string, href: string) => {
    if (typeof window === 'undefined') return;
    const currentPath = window.location.pathname;

    // If currently on /matches and switching between likes and chats:
    if (currentPath === '/matches' && (key === 'likes' || key === 'chats')) {
      e.preventDefault();
      const targetTab = key === 'likes' ? 'likes' : 'matches';
      window.history.replaceState(null, '', href);
      window.dispatchEvent(new CustomEvent('cupid-switch-match-tab', { detail: targetTab }));
      return;
    }
  };

  const signOut = async () => {
    clearClientSessionCache();
    await supabase.auth.signOut();
    router.replace('/');
  };

  const NAV_ITEMS = [
    { key: 'browse',   label: 'Discover', isLogo: true,  icon: null,          href: '/browse',              hasBadge: false },
    { key: 'likes',    label: 'Likes',    isLogo: false, icon: Heart,         href: '/matches?tab=likes',   hasBadge: unreadLikesCount > 0 },
    { key: 'chats',    label: 'Chats',    isLogo: false, icon: MessageCircle, href: '/matches?tab=matches', hasBadge: unreadMsgsCount > 0 },
    { key: 'settings', label: 'Settings', isLogo: false, icon: Settings,      href: '/my-profile',          hasBadge: false },
  ];

  const getIsActive = (key: string) => {
    if (active) {
      if (key === 'browse' && active === 'browse') return true;
      if (key === 'likes' && active === 'likes') return true;
      if (key === 'chats' && (active === 'chats' || active === 'matches')) return true;
      if (key === 'settings' && (active === 'settings' || active === 'profile')) return true;
    }
    const path = pathname || (typeof window !== 'undefined' ? window.location.pathname : '');
    const search = new URLSearchParams(currentSearch || (typeof window !== 'undefined' ? window.location.search : ''));
    if (key === 'browse') return path === '/browse';
    if (key === 'likes') return path === '/matches' && search.get('tab') === 'likes';
    if (key === 'chats') return path.startsWith('/chat') || (path === '/matches' && search.get('tab') !== 'likes');
    if (key === 'settings') return path === '/my-profile';
    return false;
  };

  const resolvedActive = getIsActive('browse') ? 'browse' : '';

  const styleTag = `
    .nav-desktop-links { display: flex; gap: 4px; }
    .nav-desktop-logout { display: flex; align-items: center; gap: 6px; }
    .app-bottom-nav { display: none; }
    .app-top-brand { display: none; }
    
    /* Universal Mobile View (<=768px): Show Bottom Nav Bar on all mobile devices/browsers */
    @media (max-width: 768px) {
      .nav-desktop-links, .nav-desktop-logout { display: none !important; }
      .top-navbar-hidden-on-mobile { display: none !important; }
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
      
      {/* ─── Top Navbar (Sleek Happn-Style Top Bar) ─── */}
      <nav className={`top-navbar-container ${resolvedActive !== 'browse' ? 'top-navbar-hidden-on-mobile' : ''}`} style={{
        position: 'fixed', top: 0, left: 0, right: 0, zIndex: 100,
        background: 'rgba(253,248,245,0.94)', backdropFilter: 'blur(20px)',
        WebkitBackdropFilter: 'blur(20px)',
        borderBottom: '1px solid rgba(28,25,23,0.07)',
        padding: '0 16px', height: 64,
        display: 'flex', alignItems: 'center', justifyContent: 'space-between',
        boxShadow: '0 1px 12px rgba(28,25,23,0.04)',
      }}>
        {/* Logo */}
        <Link href="/browse" style={{ textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 9 }}>
          <img src="/logo.png" alt="Cupid Logo" style={{ width: 36, height: 36, borderRadius: 10, objectFit: 'contain' }} />
          <span style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: 22, fontWeight: 800, color: '#1C1917', letterSpacing: '-0.02em' }}>Cupid</span>
        </Link>

        {/* Desktop Nav links */}
        <div className="nav-desktop-links">
          {NAV_ITEMS.map(({ key, label, isLogo, icon: Icon, href, hasBadge }) => {
            const isActive = getIsActive(key);
            return (
              <Link
                key={key}
                href={href}
                onClick={(e) => handleNavClick(e, key, href)}
                onMouseEnter={() => router.prefetch(href)}
                style={{
                  textDecoration: 'none', display: 'flex', alignItems: 'center', gap: 7,
                  padding: '8px 16px', borderRadius: 12,
                  background: isActive ? 'rgba(255,106,57,0.1)' : 'transparent',
                  color: isActive ? '#FF6A39' : '#6B7280',
                  fontSize: 14, fontWeight: 700,
                  border: isActive ? '1px solid rgba(255,106,57,0.2)' : '1px solid transparent',
                  transition: 'all 0.18s',
                }}
              >
                <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', justifyContent: 'center' }}>
                  {isLogo ? (
                    <img
                      src="/logo.png"
                      alt="Discover"
                      style={{
                        width: 19,
                        height: 19,
                        borderRadius: 5,
                        objectFit: 'contain',
                        filter: isActive ? 'none' : 'grayscale(40%) opacity(0.85)',
                      }}
                    />
                  ) : Icon ? (
                    <Icon size={17} strokeWidth={isActive ? 2.5 : 2} />
                  ) : null}
                  {hasBadge && (
                    <span style={{
                      position: 'absolute',
                      top: -3,
                      right: -3,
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
            );
          })}
        </div>

        {/* Top Right Actions: Preferences + Notifications + Profile Avatar */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 10 }}>
          {/* Preferences Button */}
          <button
            onClick={handleOpenPreferences}
            title="Preferences & Filters"
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              background: 'white',
              border: '1px solid rgba(28,25,23,0.1)',
              color: '#374151',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              cursor: 'pointer',
              transition: 'all 0.18s ease',
              boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(255,106,57,0.4)';
              (e.currentTarget as HTMLButtonElement).style.color = '#FF6A39';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(28,25,23,0.1)';
              (e.currentTarget as HTMLButtonElement).style.color = '#374151';
            }}
          >
            <SlidersHorizontal size={18} strokeWidth={2.2} />
          </button>

          {/* Notifications Bell */}
          <Link
            href="/matches?tab=likes"
            title="Notifications & Likes"
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              background: 'white',
              border: '1px solid rgba(28,25,23,0.1)',
              color: '#374151',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
              textDecoration: 'none',
              transition: 'all 0.18s ease',
              boxShadow: '0 2px 6px rgba(0,0,0,0.03)',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLElement).style.borderColor = 'rgba(255,106,57,0.4)';
              (e.currentTarget as HTMLElement).style.color = '#FF6A39';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLElement).style.borderColor = 'rgba(28,25,23,0.1)';
              (e.currentTarget as HTMLElement).style.color = '#374151';
            }}
          >
            <Bell size={18} strokeWidth={2.2} />
            {hasNotification && (
              <span
                style={{
                  position: 'absolute',
                  top: 7,
                  right: 7,
                  width: 8,
                  height: 8,
                  borderRadius: '50%',
                  background: '#EF4444',
                  border: '2px solid white',
                }}
              />
            )}
          </Link>

          {/* User Profile Avatar (Click to Preview Profile) */}
          <button
            onClick={() => setShowProfilePreview(true)}
            title="Click to Preview Your Profile"
            style={{
              width: 38,
              height: 38,
              borderRadius: 12,
              overflow: 'hidden',
              border: '2px solid #FF6A39',
              background: '#FFF5F2',
              padding: 0,
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              position: 'relative',
              boxShadow: '0 3px 10px rgba(255,106,57,0.22)',
              transition: 'transform 0.18s ease',
            }}
            onMouseEnter={e => {
              (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1.06)';
            }}
            onMouseLeave={e => {
              (e.currentTarget as HTMLButtonElement).style.transform = 'scale(1)';
            }}
          >
            {myProfile?.photos?.[0] ? (
              <SmoothImage
                src={myProfile.photos[0]}
                alt={myProfile.full_name || 'My Profile'}
                loading="eager"
                style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }}
              />
            ) : (
              <User size={19} color="#FF6A39" />
            )}
          </button>

          {/* Desktop Logout Button */}
          <div className="nav-desktop-logout">
            <button onClick={signOut} style={{
              background: '#F9FAFB', border: '1px solid #E5E7EB', borderRadius: 10,
              padding: '8px 14px', color: '#6B7280', cursor: 'pointer',
              display: 'flex', alignItems: 'center', gap: 6, fontSize: 13, fontWeight: 500,
              transition: 'all 0.18s',
            }}
              onMouseEnter={e => { (e.currentTarget as HTMLButtonElement).style.color = '#FF6A39'; (e.currentTarget as HTMLButtonElement).style.borderColor = 'rgba(255,106,57,0.3)'; }}
              onMouseLeave={e => { (e.currentTarget as HTMLButtonElement).style.color = '#6B7280'; (e.currentTarget as HTMLButtonElement).style.borderColor = '#E5E7EB'; }}>
              <LogOut size={14} />
            </button>
          </div>
        </div>
      </nav>

      {/* ─── Profile Preview Modal ─── */}
      <ProfilePreviewModal
        isOpen={showProfilePreview}
        onClose={() => setShowProfilePreview(false)}
        profile={myProfile}
      />



      {/* ─── Premium App Top Brand Header (Only visible in PWA mode) ─── */}
      <div className="app-top-brand">
        <img src="/logo.png" alt="Cupid Logo" style={{ width: 32, height: 32, borderRadius: 8, objectFit: 'contain' }} />
        <span style={{ fontFamily: 'Plus Jakarta Sans, sans-serif', fontSize: 20, fontWeight: 800, color: '#1C1917', letterSpacing: '-0.02em' }}>Cupid</span>
      </div>

      {/* ─── Premium Mobile Bottom Tab Bar (Universal across all mobile views) ─── */}
      <div className="app-bottom-nav">
        {NAV_ITEMS.map(({ key, label, isLogo, icon: Icon, href, hasBadge }) => {
          const isActive = getIsActive(key);
          return (
            <Link
              key={key}
              href={href}
              onClick={(e) => handleNavClick(e, key, href)}
              onMouseEnter={() => router.prefetch(href)}
              style={{
                display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4,
                textDecoration: 'none', color: isActive ? '#FF6A39' : '#8C786E',
                transition: 'all 0.18s ease',
                transform: isActive ? 'scale(1.05)' : 'scale(1)',
                padding: '6px 12px', borderRadius: 16,
                background: isActive ? 'rgba(255,106,57,0.1)' : 'transparent',
                flex: 1,
                maxWidth: 80,
              }}
            >
              <div style={{ position: 'relative', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                {isLogo ? (
                  <div style={{
                    width: 26,
                    height: 26,
                    borderRadius: 8,
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: isActive ? 'rgba(255,106,57,0.15)' : 'transparent',
                    boxShadow: isActive ? '0 2px 8px rgba(255,106,57,0.25)' : 'none',
                    transition: 'all 0.18s ease',
                  }}>
                    <img
                      src="/logo.png"
                      alt="Discover Cupid"
                      style={{
                        width: 24,
                        height: 24,
                        borderRadius: 7,
                        objectFit: 'contain',
                        filter: isActive ? 'none' : 'grayscale(50%) opacity(0.75)',
                        transition: 'all 0.18s ease',
                      }}
                    />
                  </div>
                ) : Icon ? (
                  <Icon size={22} color={isActive ? '#FF6A39' : '#8C786E'} strokeWidth={isActive ? 2.5 : 2} />
                ) : null}
                {hasBadge && (
                  <span style={{
                    position: 'absolute', top: -3, right: -4, width: 8, height: 8,
                    borderRadius: '50%', background: '#EF4444', border: '2px solid white'
                  }} />
                )}
              </div>
              <span style={{ fontSize: 11, fontWeight: isActive ? 800 : 600, color: isActive ? '#FF6A39' : '#8C786E', letterSpacing: '-0.01em' }}>
                {label}
              </span>
            </Link>
          );
        })}
      </div>
    </>
  );
}
