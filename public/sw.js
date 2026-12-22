const CACHE_NAME = 'insulation-pro-v3.26.1';
const CORE_ASSETS = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icon-192.png',
  './icon-512.png'
];

async function precacheAllAssets() {
  const cache = await caches.open(CACHE_NAME);
  let assetsToCache = [...CORE_ASSETS];
  try {
    const res = await fetch('./precache-manifest.json', { cache: 'no-store' });
    if (res && res.ok) {
      const list = await res.json();
      if (Array.isArray(list) && list.length > 0) {
        assetsToCache = Array.from(new Set([...CORE_ASSETS, ...list]));
      }
    }
  } catch {
    // Fallback to CORE_ASSETS when manifest is unavailable
  }
  await Promise.allSettled(
    assetsToCache.map((url) =>
      cache.add(url).catch(() => {
        // Skip individual failures without aborting install
      })
    )
  );
}

self.addEventListener('install', (event) => {
  event.waitUntil(precacheAllAssets().then(() => self.skipWaiting()));
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return;

  // Immutable Vite hashed assets: cache-first for instant offline/weak-signal loads
  if (url.pathname.includes('/assets/')) {
    event.respondWith(
      caches.match(req).then((cached) => {
        if (cached) return cached;
        return fetch(req)
          .then((res) => {
            if (res && res.status === 200) {
              const clone = res.clone();
              caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
            }
            return res;
          })
          .catch(() => caches.match(req).then((m) => m || new Response('', { status: 503, statusText: 'Offline' })));
      })
    );
    return;
  }

  // HTML / manifest / icons: network-first with cache fallback
  event.respondWith(
    fetch(req)
      .then((res) => {
        if (res && res.status === 200) {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone)).catch(() => {});
        }
        return res;
      })
      .catch(() => caches.match(req).then((m) => m || (req.mode === 'navigate' ? caches.match('./index.html') : null)).then((r) => r || new Response('', { status: 503, statusText: 'Offline' })))
  );
});
