// Respiro service worker: pre-cache the app shell, work offline.
// Bump VERSION when you change any cached file.
const VERSION = 'respiro-v1';
const SHELL = ['./', 'index.html', 'app.css', 'app.js', 'offline.html', 'privacy.html', 'manifest.webmanifest', 'icons/icon-192.png', 'icons/icon-512.png', 'icons/apple-touch-icon.png'];

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((cache) => cache.addAll(SHELL)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;

  if (request.mode === 'navigate') {
    // Network first so updates show up, cache when offline, offline page as last resort.
    event.respondWith(
      fetch(request)
        .catch(() => caches.match(request, { ignoreSearch: true }))
        .then((res) => res || caches.match('offline.html')),
    );
    return;
  }
  // Everything else: cache first, refresh in the background.
  event.respondWith(
    caches.match(request).then((cached) => {
      const refresh = fetch(request).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(request, copy)); }
        return res;
      });
      return cached || refresh;
    }),
  );
});
