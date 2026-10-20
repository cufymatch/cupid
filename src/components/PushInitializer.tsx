'use client';
import { useEffect, useState, useRef } from 'react';
import { supabase } from '@/lib/supabase';
import { Bell, AlertTriangle } from 'lucide-react';
import { showCupidAlert } from '@/lib/alerts';

function urlBase64ToUint8Array(base64String: string) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4);
  const base64 = (base64String + padding)
    .replace(/\-/g, '+')
    .replace(/_/g, '/');

  const rawData = window.atob(base64);
  const outputArray = new Uint8Array(rawData.length);

  for (let i = 0; i < rawData.length; ++i) {
    outputArray[i] = rawData.charCodeAt(i);
  }
  return outputArray;
}

export default function PushInitializer() {
  const [userId, setUserId] = useState<string | null>(null);
  const [permission, setPermission] = useState<NotificationPermission>('default');
  const [dismissed, setDismissed] = useState(false);
  const realtimeChannelRef = useRef<any>(null);

  const registerAndSubscribe = async (uId: string) => {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return;
    }
    try {
      const registration = await navigator.serviceWorker.register('/sw.js');
      
      // Wait for service worker to activate
      if (registration.installing) {
        await new Promise<void>((resolve) => {
          registration.installing?.addEventListener('statechange', (e) => {
            if ((e.target as any).state === 'activated') {
              resolve();
            }
          });
        });
      }

      const perm = await Notification.requestPermission();
      setPermission(perm);
      if (perm !== 'granted') {
        return;
      }

      const vapidPublicKey = process.env.NEXT_PUBLIC_VAPID_PUBLIC_KEY;
      if (!vapidPublicKey) {
        console.error('VAPID public key not found in env');
        return;
      }

      let subscription = await registration.pushManager.getSubscription();
      if (!subscription) {
        subscription = await registration.pushManager.subscribe({
          userVisibleOnly: true,
          applicationServerKey: urlBase64ToUint8Array(vapidPublicKey)
        });
      }

      let sessionToken = '';
      try {
        const { data: { session } } = await supabase.auth.getSession();
        sessionToken = session?.access_token || '';
      } catch {}

      await fetch('/api/push-subscribe', {
        method: 'POST',
        headers: { 
          'Content-Type': 'application/json',
          ...(sessionToken ? { 'Authorization': `Bearer ${sessionToken}` } : {})
        },
        body: JSON.stringify({ subscription, userId: uId })
      });
    } catch (err) {
      console.error('Error during push registration:', err);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    const syncUser = (uId: string) => {
      setUserId(uId);
      try {
        if ((window as any).CupidNativeBridge?.setUserId) {
          (window as any).CupidNativeBridge.setUserId(uId);
        }
      } catch {}
      if ('Notification' in window && Notification.permission === 'granted') {
        registerAndSubscribe(uId);
      }
    };

    if ('Notification' in window) {
      setPermission(Notification.permission);
      
      // Trigger native notification permission popup if default
      if (Notification.permission === 'default') {
        Notification.requestPermission().then((res) => {
          setPermission(res);
          supabase.auth.getUser().then(({ data: { user } }) => {
            if (user && res === 'granted') {
              syncUser(user.id);
            }
          });
        }).catch(() => {});
      }
    }

    const { data: { subscription: authSub } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        syncUser(session.user.id);
      } else {
        setUserId(null);
      }
    });

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        syncUser(user.id);
      }
    });

    // Check if previously dismissed in this session
    if (sessionStorage.getItem('cupid_push_banner_dismissed') === 'true') {
      setDismissed(true);
    }

    return () => {
      authSub.unsubscribe();
    };
  }, []);

  // Real-time listener for incoming likes, matches, and broadcast alerts
  useEffect(() => {
    if (!userId) return;

    const channel = supabase.channel(`user_notifications:${userId}`)
      .on('broadcast', { event: 'notify' }, ({ payload }) => {
        const senderTag = 'sender_' + (payload.senderId || payload.type || 'general');

        // 1. Native Android App notification bar
        try {
          if ((window as any).CupidNativeBridge?.showNativeNotification) {
            (window as any).CupidNativeBridge.showNativeNotification(
              payload.title || "Cupid",
              payload.body || "New activity on your profile",
              payload.url || "/matches",
              senderTag
            );
          }
        } catch {}

        // 2. Mobile Browser / PWA Phone Notification Bar (Service Worker)
        try {
          if (typeof window !== 'undefined' && 'Notification' in window && Notification.permission === 'granted' && 'serviceWorker' in navigator) {
            navigator.serviceWorker.ready.then((reg) => {
              reg.getNotifications({ tag: senderTag }).then((activeNotifs) => {
                let count = 1;
                let bodyText = payload.body || 'New activity on your profile';

                if (activeNotifs && activeNotifs.length > 0 && payload.type === 'message') {
                  const oldData = activeNotifs[0].data || {};
                  count = (oldData.count || 1) + 1;
                  bodyText = `${count} new messages`;
                }

                reg.showNotification(payload.title || "Cupid", {
                  body: bodyText,
                  icon: '/icon.png',
                  badge: '/icon.png',
                  tag: senderTag, // Groups messages per sender so 1 person doesn't create multiple notifications!
                  renotify: true,
                  data: {
                    url: payload.url || '/matches',
                    senderId: payload.senderId,
                    count: count
                  }
                });
              }).catch(() => {});
            }).catch(() => {});
          }
        } catch {}

        // 3. Sleek In-app popup alert (clean, thin, no star, tap to open)
        showCupidAlert({
          title: payload.title || "Cupid",
          message: payload.body || "New activity on your profile",
          url: payload.url || "/matches",
          duration: 3800,
        });

        // 4. Dispatch live event so matches/chats page reloads instantly without delay
        if (typeof window !== 'undefined') {
          window.dispatchEvent(new CustomEvent('cupid-new-message-received', { detail: payload }));
          window.dispatchEvent(new CustomEvent('cupid-refresh-matches', { detail: payload }));
        }
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'matches',
        filter: `user1_id=eq.${userId}`
      }, () => {
        handleMatchNotification();
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'matches',
        filter: `user2_id=eq.${userId}`
      }, () => {
        handleMatchNotification();
      })
      .on('postgres_changes', {
        event: 'INSERT',
        schema: 'public',
        table: 'likes',
        filter: `to_user_id=eq.${userId}`
      }, () => {
        handleLikeNotification();
      })
      .subscribe();

    realtimeChannelRef.current = channel;

    return () => {
      if (realtimeChannelRef.current) {
        supabase.removeChannel(realtimeChannelRef.current);
      }
    };
  }, [userId]);

  const handleMatchNotification = () => {
    try {
      // Native Android App notification
      if ((window as any).CupidNativeBridge?.showNativeNotification) {
        (window as any).CupidNativeBridge.showNativeNotification(
          "Cupid • New Match",
          "You have a new connection! Say hello on Cupid.",
          "/matches",
          "match_general"
        );
      }
    } catch {}

    // In-app alert popup
    showCupidAlert({
      title: "New Match",
      message: "You have a new connection! Open chats to say hello.",
      url: "/matches",
      duration: 3800,
    });

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('cupid-refresh-matches'));
    }
  };

  const handleLikeNotification = () => {
    try {
      // Native Android App notification
      if ((window as any).CupidNativeBridge?.showNativeNotification) {
        (window as any).CupidNativeBridge.showNativeNotification(
          "Cupid • New Like",
          "Someone liked your profile on Cupid.",
          "/matches?tab=likes",
          "like_general"
        );
      }
    } catch {}

    // In-app alert popup
    showCupidAlert({
      title: "New Like",
      message: "Someone just liked your profile on Cupid.",
      url: "/matches?tab=likes",
      duration: 3800,
    });

    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('cupid-refresh-matches'));
    }
  };

  const handleDismiss = () => {
    setDismissed(true);
    sessionStorage.setItem('cupid_push_banner_dismissed', 'true');
  };

  if (!userId || dismissed || permission === 'granted' || typeof window === 'undefined' || !('Notification' in window)) {
    return null;
  }

  return (
    <div style={{
      position: 'fixed',
      bottom: 24,
      left: '50%',
      transform: 'translateX(-50%)',
      width: 'calc(100% - 32px)',
      maxWidth: 420,
      background: 'rgba(255, 255, 255, 0.96)',
      backdropFilter: 'blur(20px)',
      WebkitBackdropFilter: 'blur(20px)',
      borderRadius: 22,
      padding: '16px 18px',
      boxShadow: '0 20px 48px -10px rgba(0, 0, 0, 0.16), 0 4px 12px rgba(0, 0, 0, 0.04)',
      zIndex: 999999,
      fontFamily: '"Plus Jakarta Sans", -apple-system, BlinkMacSystemFont, sans-serif',
      display: 'flex',
      alignItems: 'center',
      gap: 12,
      border: '1px solid rgba(0,0,0,0.04)',
    }}>
      <div style={{ 
        background: permission === 'denied' ? 'rgba(239, 68, 68, 0.1)' : 'rgba(255, 90, 54, 0.1)', 
        borderRadius: '50%', 
        width: 38, 
        height: 38, 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        flexShrink: 0 
      }}>
        {permission === 'denied' ? (
          <AlertTriangle size={18} color="#EF4444" />
        ) : (
          <Bell size={18} color="#FF5A36" />
        )}
      </div>
      
      <div style={{ flex: 1, minWidth: 0 }}>
        <h4 style={{ margin: 0, fontSize: 13.5, fontWeight: 800, color: '#181716', marginBottom: 2, letterSpacing: '-0.01em' }}>
          {permission === 'denied' ? 'Notifications Blocked' : 'Enable Alerts'}
        </h4>
        <p style={{ margin: 0, fontSize: 11.5, color: '#4B5563', lineHeight: 1.4, fontWeight: 500 }}>
          {permission === 'denied' 
            ? 'To receive match and message alerts, please enable notifications in browser settings.'
            : 'Stay updated when someone likes you, matches with you, or sends you a message.'}
        </p>
      </div>

      <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 }}>
        {permission === 'default' && (
          <button 
            onClick={async () => {
              const res = await Notification.requestPermission();
              setPermission(res);
              if (res === 'granted' && userId) {
                registerAndSubscribe(userId);
              }
            }} 
            style={{ 
              background: '#FF5A36', 
              border: 'none', 
              borderRadius: 12, 
              padding: '8px 14px', 
              color: 'white', 
              fontSize: 12, 
              fontWeight: 700, 
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              boxShadow: '0 4px 14px rgba(255, 90, 54, 0.3)'
            }}
          >
            Enable
          </button>
        )}
        <button onClick={handleDismiss} style={{ background: 'none', border: 'none', color: '#9CA3AF', cursor: 'pointer', padding: 4, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
          <span style={{ fontSize: 18, fontWeight: 300 }}>✕</span>
        </button>
      </div>
    </div>
  );
}
