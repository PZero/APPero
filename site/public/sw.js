// APPerò service worker. __BUILD_ID__ is replaced at build time (scripts/postbuild.mjs).
// Strategy: pages network-first (fresh content after each deploy), falling back to the cache
// and then to offline.html; static assets stale-while-revalidate.
const VERSION = 'appero-__BUILD_ID__';
const scope = self.registration.scope; // e.g. https://pzero.github.io/APPero/
const PRECACHE = ['offline.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png'].map((p) => new URL(p, scope).href);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECACHE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('appero-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(scope)) return;
  if (url.pathname.endsWith('/build.json')) return; // always live

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request)
        .then((res) => {
          if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(request, copy)); }
          return res;
        })
        .catch(() => caches.match(request).then((hit) => hit || caches.match(new URL('offline.html', scope).href))),
    );
    return;
  }
  event.respondWith(
    caches.match(request).then((cached) => {
      const refresh = fetch(request).then((res) => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(request, copy)); }
        return res;
      }).catch(() => cached);
      return cached || refresh;
    }),
  );
});
