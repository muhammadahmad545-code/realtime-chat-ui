/* global self, caches, clients, fetch, URL */
// Shows notifications while the website is closed, and a friendly page without a
// connection. Nothing else is kept, so nobody ever sees an old version of the site.
const OFFLINE = '/offline.html';
const PARTS = ['/icon.svg', '/offline.js'];
const KEPT = 'offline-3';

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches
      .open(KEPT)
      .then((cache) => cache.addAll([OFFLINE, ...PARTS]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name !== KEPT)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.mode === 'navigate') {
    event.respondWith(fetch(event.request).catch(() => caches.match(OFFLINE)));
  } else if (PARTS.includes(new URL(event.request.url).pathname)) {
    event.respondWith(
      fetch(event.request).catch(() => caches.match(event.request)),
    );
  }
});

self.addEventListener('push', (event) => {
  let note = {};
  try {
    note = event.data.json();
  } catch {
    // The browser wants to see something for every push.
  }
  event.waitUntil(
    self.registration.showNotification(note.title ?? 'Realtime Chat', {
      body: note.body ?? 'You have a new message',
      tag: note.tag ?? 'chat',
      renotify: true,
      icon: '/icon-192.png',
      badge: '/badge.png',
      data: { url: note.url ?? '/' },
    }),
  );
});

self.addEventListener('notificationclick', (event) => {
  event.notification.close();
  const { origin } = self.location;
  const page = new URL(event.notification.data?.url ?? '/', origin);
  // Only ever a page of this site.
  const url = page.origin === origin ? page.pathname + page.search : '/';
  const show = async () => {
    const open = await clients.matchAll({
      type: 'window',
      includeUncontrolled: true,
    });
    const best = open.find((client) => client.focused) ?? open[0];
    if (!best) return clients.openWindow(url);
    best.postMessage({ open: url });
    return best.focus();
  };
  event.waitUntil(show());
});
