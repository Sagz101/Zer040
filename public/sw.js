const CACHE_NAME = 'zero40-shell-v2';
const BASE_PATH = new URL(self.registration.scope).pathname;
const SHELL_URLS = [
  '',
  'index.html',
  'manifest.webmanifest',
  'icon.svg',
  'pwa-192x192.png',
  'pwa-512x512.png',
  'apple-touch-icon.png',
].map((path) => new URL(path, self.registration.scope).pathname);

const INDEX_URL = SHELL_URLS[1];
const STATIC_ASSET_EXT = /\.(?:js|css|png|jpg|jpeg|webp|svg|ico|woff2?|mp3|wav|ogg|glb)$/i;

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(SHELL_URLS.map((url) => cache.add(url))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys
        .filter((key) => key.startsWith('zero40-shell-') && key !== CACHE_NAME)
        .map((key) => caches.delete(key))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin || !url.pathname.startsWith(BASE_PATH)) return;
  const relativePath = url.pathname.slice(BASE_PATH.length);
  if (relativePath.startsWith('api/') || relativePath.startsWith('ws')) return;

  if (request.mode === 'navigate') {
    event.respondWith(
      fetch(request).then((response) => {
        if (response.ok && response.type === 'basic') {
          caches.open(CACHE_NAME).then((cache) => cache.put(INDEX_URL, response.clone()));
        }
        return response;
      }).catch(() => caches.match(INDEX_URL).then((cached) => cached || Response.error())),
    );
    return;
  }

  if (relativePath.startsWith('assets/') || STATIC_ASSET_EXT.test(relativePath)) {
    event.respondWith(
      caches.open(CACHE_NAME).then(async (cache) => {
        const cached = await cache.match(request);
        const networkPromise = fetch(request).then((response) => {
          if (response.ok && response.type === 'basic') cache.put(request, response.clone());
          return response;
        }).catch(() => cached || Response.error());
        return cached || networkPromise;
      }),
    );
  }
});
