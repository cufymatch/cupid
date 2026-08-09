'use client';
import { useEffect } from 'react';
import { supabase } from '@/lib/supabase';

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
  useEffect(() => {
    if (
      typeof window === 'undefined' ||
      !('serviceWorker' in navigator) ||
      !('PushManager' in window)
    ) {
      return;
    }

    const registerAndSubscribe = async (userId: string) => {
      try {
        const registration = await navigator.serviceWorker.register('/sw.js');
        
        // Wait for it to be active
        if (registration.installing) {
          await new Promise<void>((resolve) => {
            registration.installing?.addEventListener('statechange', (e) => {
              if ((e.target as any).state === 'activated') {
                resolve();
              }
            });
          });
        }

        const permission = await Notification.requestPermission();
        if (permission !== 'granted') {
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
          body: JSON.stringify({ subscription, userId })
        });
      } catch (err) {
        console.error('Error during push registration:', err);
      }
    };

    const { data: { subscription: authSub } } = supabase.auth.onAuthStateChange((event, session) => {
      if (session?.user) {
        registerAndSubscribe(session.user.id);
      }
    });

    supabase.auth.getUser().then(({ data: { user } }) => {
      if (user) {
        registerAndSubscribe(user.id);
      }
    });

    return () => {
      authSub.unsubscribe();
    };
  }, []);

  return null;
}
