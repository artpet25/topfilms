const CACHE_NAME = 'films-nounous-v57';

const PRECACHE_ASSETS = [
  '/topfilms/',
  '/topfilms/index.html',
  '/topfilms/manifest.json',
  '/topfilms/icons/icon.svg',
  '/topfilms/icons/icon-192.png',
  '/topfilms/icons/icon-512.png',
  '/topfilms/icons/apple-touch-icon.png',
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    // cache:'reload' contourne le cache HTTP de GitHub Pages (10 min),
    // sinon une ancienne version de index.html pouvait être remise en cache.
    caches.open(CACHE_NAME).then((cache) =>
      cache.addAll(PRECACHE_ASSETS.map((u) => new Request(u, { cache: 'reload' })))
    )
  );
  self.skipWaiting();
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;

  const url = new URL(event.request.url);

  // Network-first for Google Fonts (always try to get fresh)
  if (url.hostname.includes('fonts.googleapis.com') || url.hostname.includes('fonts.gstatic.com')) {
    event.respondWith(
      fetch(event.request).catch(() => caches.match(event.request))
    );
    return;
  }

  // Network-first pour la page elle-même : toujours la dernière version
  // en ligne, et le cache seulement hors connexion.
  if (url.origin === self.location.origin &&
      (event.request.mode === 'navigate' || url.pathname.endsWith('/') || url.pathname.endsWith('.html'))) {
    event.respondWith(
      fetch(event.request, { cache: 'no-store' }).then((response) => {
        if (response && response.status === 200 && response.type === 'basic') {
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
        }
        return response;
      }).catch(() => caches.match(event.request).then((c) => c || caches.match('/topfilms/index.html')))
    );
    return;
  }

  // Cache-first for other same-origin assets (only cache 'basic' responses to avoid
  // storing opaque / proxied / corrupt replies forever).
  if (url.origin === self.location.origin) {
    event.respondWith(
      caches.match(event.request).then((cached) => {
        if (cached) return cached;
        return fetch(event.request).then((response) => {
          if (!response || response.status !== 200 || response.type !== 'basic') return response;
          const clone = response.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(event.request, clone));
          return response;
        });
      })
    );
  }
});
