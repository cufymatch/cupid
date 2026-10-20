self.addEventListener('install', function(event) {
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('push', function(event) {
  if (!event.data) return;
  try {
    const data = event.data.json();
    
    // Grouping message notifications similar to WhatsApp
    if (data.type === 'message') {
      const senderId = data.senderId;
      const senderName = data.senderName || 'Someone';
      const newMsgText = data.body;
      const tag = 'msg_' + senderId;

      event.waitUntil(
        self.registration.getNotifications({ tag: tag }).then(function(notifications) {
          let count = 1;
          let bodyText = newMsgText;

          if (notifications && notifications.length > 0) {
            const activeNotification = notifications[0];
            const oldData = activeNotification.data || {};
            count = (oldData.count || 1) + 1;
            bodyText = count + ' new messages from ' + senderName;
          }

          const options = {
            body: bodyText,
            icon: '/icon.png',
            badge: '/icon.png',
            vibrate: [100, 50, 100],
            tag: tag,
            data: {
              url: data.url,
              count: count,
              senderId: senderId
            }
          };

          const notifTitle = (data.title && data.title.startsWith('Cupid')) 
            ? data.title 
            : ('Cupid • ' + senderName);

          return self.registration.showNotification(notifTitle, options);
        })
      );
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
      
      event.waitUntil(
        self.registration.showNotification(notifTitle, options)
      );
    }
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
