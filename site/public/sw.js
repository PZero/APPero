// APPerò service worker. __BUILD_ID__ is replaced at build time (scripts/postbuild.mjs).
// Strategy:
// - Pages (navigations) and build.json: network-first with { cache: 'no-cache' }, so the browser
//   HTTP cache (GitHub Pages sends max-age=600) is always revalidated and content is fresh after a
//   deploy; offline falls back to the cached copy, then to offline.html.
// - Hashed assets (_astro/*): cache-first (immutable, the name changes with the content).
// - Other static files: stale-while-revalidate.
// - Updates: a new worker does NOT skipWaiting on install. It waits until the page asks for it
//   with { type: 'SKIP_WAITING' } (the "Aggiorna" toast in client/shell.ts), then activates,
//   claims the clients and the page reloads once. First install activates immediately (nothing to
//   interrupt). Old caches are deleted on activate.
const VERSION = 'appero-__BUILD_ID__';
const scope = self.registration.scope; // e.g. https://pzero.github.io/APPero/
const PRECACHE = ['offline.html', 'manifest.webmanifest', 'icons/icon.svg', 'icons/icon-192.png'].map((p) => new URL(p, scope).href);

self.addEventListener('install', (event) => {
  event.waitUntil(caches.open(VERSION).then((c) => c.addAll(PRECACHE)));
});

self.addEventListener('message', (event) => {
  if (event.data && event.data.type === 'SKIP_WAITING') self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith('appero-') && k !== VERSION).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

const put = (request, res) => {
  if (res.ok) { const copy = res.clone(); caches.open(VERSION).then((c) => c.put(request, copy)); }
  return res;
};

self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== 'GET' || url.origin !== self.location.origin || !url.href.startsWith(scope)) return;

  const fresh = request.mode === 'navigate' || url.pathname.endsWith('/build.json') || url.pathname.endsWith('.json');
  if (fresh) {
    event.respondWith(
      fetch(request, { cache: 'no-cache' })
        .then((res) => put(request, res))
        .catch(() => caches.match(request).then((hit) => hit || (request.mode === 'navigate' ? caches.match(new URL('offline.html', scope).href) : Response.error()))),
    );
    return;
  }

  if (url.pathname.includes('/_astro/')) {
    event.respondWith(caches.match(request).then((hit) => hit || fetch(request).then((res) => put(request, res))));
    return;
  }

  event.respondWith(
    caches.match(request).then((cached) => {
      const refresh = fetch(request).then((res) => put(request, res)).catch(() => cached);
      return cached || refresh;
    }),
  );
});
