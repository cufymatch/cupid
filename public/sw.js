const STATIC_CACHE = 'cupid-static-v2';

self.addEventListener('install', function(event) {
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  event.waitUntil(
    caches.keys().then(function(keys) {
      return Promise.all(
        keys
          .filter(function(key) { return key !== STATIC_CACHE && key.startsWith('cupid-static-'); })
          .map(function(key) { return caches.delete(key); })
      );
    }).then(function() {
      return self.clients.claim();
    })
  );
});

function isStaticAssetRequest(url) {
  if (url.origin !== self.location.origin) return false;
  const p = url.pathname;
  return (
    p.startsWith('/photos/') ||
    p.startsWith('/stickers/') ||
    p === '/logo.png' ||
    p === '/icon.png' ||
    p === '/chat-bg.png' ||
    p === '/signup.webp' ||
    p === '/cupid-elite-logo.png' ||
    p === '/cupid-empty-chats-transparent.png' ||
    p === '/cupid-empty-likes-transparent.png' ||
    p === '/cupid-seen-all-transparent.png'
  );
}

self.addEventListener('fetch', function(event) {
  if (event.request.method !== 'GET') return;
  try {
    const url = new URL(event.request.url);
    if (!isStaticAssetRequest(url)) return;

    event.respondWith(
      caches.open(STATIC_CACHE).then(function(cache) {
        return cache.match(event.request).then(function(cached) {
          const networkFetch = fetch(event.request).then(function(response) {
            if (response && response.ok) {
              cache.put(event.request, response.clone()).catch(function() {});
            }
            return response;
          }).catch(function() {
            return cached;
          });
          return cached || networkFetch;
        });
      })
    );
  } catch (e) {}
});

self.addEventListener('push', function(event) {
  if (!event.data) return;
  try {
    const data = event.data.json();

    event.waitUntil(
      self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
        const isClientVisible = clientList.some(function(client) {
          return client.visibilityState === 'visible';
        });

        const isCurrentChatOpen = clientList.some(function(client) {
          return client.visibilityState === 'visible' && data.url && client.url.includes(data.url);
        });

        // 1. If user is currently chatting with this person, do NOT show notification!
        if (isCurrentChatOpen) {
          return;
        }

        // 2. If app is currently OPEN / visible, DO NOT show phone/system notification!
        // The in-app banner in PushInitializer handles it.
        if (isClientVisible) {
          // Optionally broadcast to open windows
          clientList.forEach(function(client) {
            client.postMessage({ type: 'PUSH_NOTIFICATION', payload: data });
          });
          return;
        }

        // 3. App is in BACKGROUND / closed: show phone status bar notification!
        if (data.type === 'message') {
          const senderId = data.senderId;
          const senderName = data.senderName || 'Someone';
          const newMsgText = data.body;
          const tag = 'msg_' + (data.id || (senderId + '_' + Date.now()));

          const options = {
            body: newMsgText,
            icon: '/icon.png',
            badge: '/icon.png',
            vibrate: [100, 50, 100],
            tag: tag,
            data: {
              url: data.url || '/matches',
              senderId: senderId
            }
          };

          const notifTitle = (data.title && data.title.startsWith('Cupid')) 
            ? data.title 
            : ('Cupid • ' + senderName);

          return self.registration.showNotification(notifTitle, options);
        } else {
          // Direct notifications for other events (likes, matches, etc.)
          const notifTitle = (data.title && data.title.startsWith('Cupid')) 
            ? data.title 
            : ('Cupid • ' + (data.title || 'New Notification'));

          const options = {
            body: data.body,
            icon: '/icon.png',
            badge: '/icon.png',
            vibrate: [100, 50, 100],
            tag: data.type || 'cupid_notification',
            renotify: true,
            data: {
              url: data.url || '/'
            }
          };
          
          return self.registration.showNotification(notifTitle, options);
        }
      })
    );
  } catch (err) {
    console.error('Error handling push event:', err);
  }
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
      const url = event.notification.data.url || '/';
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if (client.url.includes(location.origin) && 'focus' in client) {
          return client.focus().then(function() {
            if ('navigate' in client) {
              return client.navigate(url);
            }
          });
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(url);
      }
    })
  );
});
