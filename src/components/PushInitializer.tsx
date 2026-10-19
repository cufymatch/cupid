'use client';
import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { Bell, AlertTriangle } from 'lucide-react';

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

      await fetch('/api/push-subscribe', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ subscription, userId: uId })
      });
    } catch (err) {
      console.error('Error during push registration:', err);
    }
  };

  useEffect(() => {
    if (typeof window === 'undefined') return;

    if ('Notification' in window) {
      setPermission(Notification.permission);
      
      // Trigger native notification permission popup if default
      if (Notification.permission === 'default') {
        Notification.requestPermission().then((res) => {
          setPermission(res);
          supabase.auth.getUser().then(({ data: { user } }) => {
            if (user && res === 'granted') {
              registerAndSubscribe(user.id);
            }
          });
        }).catch(() => {});
      }
    }

    const { data: { subscription: authSub } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        setUserId(session.user.id);
        if ('Notification' in window && Notification.permission === 'granted') {
          registerAndSubscribe(session.user.id);
        }
      } else {
        setUserId(null);
      }
    });

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        setUserId(user.id);
        if ('Notification' in window && Notification.permission === 'granted') {
          registerAndSubscribe(user.id);
        }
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
      background: 'rgba(26, 10, 30, 0.96)',
      backdropFilter: 'blur(12px)',
      WebkitBackdropFilter: 'blur(12px)',
      border: '1.5px solid rgba(255, 106, 57, 0.3)',
      borderRadius: 16,
      padding: '14px 18px',
      boxShadow: '0 8px 32px rgba(0, 0, 0, 0.4)',
      zIndex: 999999,
      fontFamily: 'Inter, sans-serif',
      display: 'flex',
      alignItems: 'center',
      gap: 12
    }}>
      <div style={{ 
        background: permission === 'denied' ? 'rgba(239, 68, 68, 0.15)' : 'rgba(255, 106, 57, 0.15)', 
        borderRadius: '50%', 
        width: 34, 
        height: 34, 
        display: 'flex', 
        alignItems: 'center', 
        justifyContent: 'center', 
        flexShrink: 0 
      }}>
        {permission === 'denied' ? (
          <AlertTriangle size={16} color="#EF4444" />
        ) : (
          <Bell size={16} color="#FF6A39" />
        )}
      </div>
      
      <div style={{ flex: 1, minWidth: 0 }}>
        <h4 style={{ margin: 0, fontSize: 13, fontWeight: 700, color: '#FFFFFF', marginBottom: 2 }}>
          {permission === 'denied' ? 'Notifications Blocked' : 'Enable Alerts'}
        </h4>
        <p style={{ margin: 0, fontSize: 11, color: '#D1D5DB', lineHeight: 1.4 }}>
          {permission === 'denied' 
            ? 'To receive match and message alerts, please enable notifications in your browser settings (App Info > Permissions > Allow Notifications).'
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
              background: 'linear-gradient(135deg, #581C3F, #FF6A39)', 
              border: 'none', 
              borderRadius: 8, 
              padding: '6px 12px', 
              color: 'white', 
              fontSize: 11, 
              fontWeight: 700, 
              cursor: 'pointer',
              whiteSpace: 'nowrap',
              boxShadow: '0 2px 8px rgba(255, 106, 57, 0.3)'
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
