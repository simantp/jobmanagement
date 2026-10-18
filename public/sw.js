// HS Creations Service Worker v1.2.1 (High-Speed Mobile PWA Caching & Background Real-Time Alerts)
const CACHE_NAME = 'hs-creations-cache-v1.2.1';

// Static immutable assets to pre-cache on install (never pre-cache dynamic authenticated routes)
const PRECACHE_ASSETS = [
  '/manifest.json',
  '/images/logo.png',
  '/images/icon-192.png',
  '/images/icon-512.png',
  '/images/apple-touch-icon.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => {
      return cache.addAll(PRECACHE_ASSETS).catch((err) => {
        console.warn('Pre-cache item failed to fetch:', err);
      });
    }).then(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames.map((name) => {
          if (name !== CACHE_NAME) {
            return caches.delete(name);
          }
        })
      );
    }).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  // Only handle GET requests
  if (event.request.method !== 'GET') {
    return;
  }

  const url = new URL(event.request.url);

  // 1. CACHE-FIRST for Static Hashed Assets (Build JS, CSS, Logos, Manifest, Webfonts)
  // These files are versioned/hashed and never change between builds.
  const isStaticHashedAsset =
    url.pathname.startsWith('/build/') ||
    url.pathname.startsWith('/images/') ||
    url.pathname === '/manifest.json' ||
    url.hostname.includes('fonts.gstatic.com') ||
    url.hostname.includes('fonts.googleapis.com');

  if (isStaticHashedAsset) {
    event.respondWith(
      caches.match(event.request).then((cachedResponse) => {
        if (cachedResponse) {
          return cachedResponse;
        }
        return fetch(event.request).then((networkResponse) => {
          if (networkResponse && networkResponse.status === 200) {
            const responseToCache = networkResponse.clone();
            caches.open(CACHE_NAME).then((cache) => {
              cache.put(event.request, responseToCache);
            });
          }
          return networkResponse;
        }).catch(() => {
          // Guaranteed valid Response fallback so respondWith never resolves to undefined
          return cachedResponse || new Response('', { status: 408, statusText: 'Request Timeout' });
        });
      })
    );
    return;
  }

  // 2. All dynamic routes (HTML pages, Inertia requests, API endpoints, /dashboard, /jobs, /login, etc.)
  // Let the browser handle them directly via native HTTP networking.
  // This preserves Inertia XHR headers, CSRF tokens, session redirects, and role authentication,
  // completely preventing "TypeError: Failed to convert value to 'Response'".
});

// Real-Time Push Notification Listener (Alerts & Team Chat - Background & Locked Screen Delivery)
self.addEventListener('push', (event) => {
  let data = {
    title: 'HS Creations Notification',
    body: 'You have a new update.',
    icon: '/images/icon-192.png',
    badge: '/images/icon-192.png',
    url: '/'
  };

  if (event.data) {
    try {
      const parsed = event.data.json();
      data = Object.assign(data, parsed);
    } catch (e) {
      data.body = event.data.text();
    }
  }

  const notifId = (data.data && data.data.notification_id) 
    ? data.data.notification_id 
    : (data.data && data.data.message_id ? `chat-${data.data.message_id}` : Date.now());

  const options = {
    body: data.body,
    icon: data.icon || '/images/icon-192.png',
    badge: data.badge || '/images/icon-192.png',
    data: data.data || { url: data.url || '/' },
    vibrate: [200, 100, 200, 100, 250],
    requireInteraction: false,
    tag: data.tag || `hs-alert-${notifId}`,
    renotify: true,
    silent: false
  };

  event.waitUntil(
    self.registration.showNotification(data.title, options).then(() => {
      // Sync device icon badge count if supported
      if ('setAppBadge' in self.navigator) {
        return self.navigator.setAppBadge().catch(() => {});
      }
    })
  );
});

// Notification Click Handler: Focus existing tab or open URL
self.addEventListener('notificationclick', (event) => {
  event.notification.close();

  // Clear device badge
  if ('clearAppBadge' in self.navigator) {
    self.navigator.clearAppBadge().catch(() => {});
  }

  const targetUrl = (event.notification.data && event.notification.data.url) 
    ? event.notification.data.url 
    : '/';

  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then((clientList) => {
      for (const client of clientList) {
        if (client.url.includes(self.registration.scope) && 'focus' in client) {
          if ('navigate' in client && targetUrl !== '/') {
            client.navigate(targetUrl);
          }
          return client.focus();
        }
      }
      if (clients.openWindow) {
        return clients.openWindow(targetUrl);
      }
    })
  );
});
