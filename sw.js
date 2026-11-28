// Goop Fishing service worker: fast return visits and offline play.
//
// - Pages, scripts, styles and the manifest: network first, so updates arrive as soon as they
//   are published; the cached copy is used only when offline.
// - Art and fonts: served from the cache straight away and refreshed in the background, so a
//   changed image shows up on the following visit.
//
// Change CACHE to clear every cached file on players' devices.
const CACHE = 'goop-fishing-v1';
const CODE = /\.(?:html|js|mjs|css|webmanifest|json)$/i;
const ART = /\.(?:webp|png|jpe?g|gif|svg|woff2?|ttf)$/i;

self.addEventListener('install', () => self.skipWaiting());

self.addEventListener('activate', (event) => {
  event.waitUntil((async () => {
    const keys = await caches.keys();
    await Promise.all(keys.filter((k) => k.startsWith('goop-fishing-') && k !== CACHE).map((k) => caches.delete(k)));
    await self.clients.claim();
  })());
});

async function networkFirst(request) {
  const cache = await caches.open(CACHE);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request, response.clone());
    return response;
  } catch (err) {
    const cached = await cache.match(request) || (request.mode === 'navigate' && (await cache.match('./') || await cache.match('index.html')));
    if (cached) return cached;
    throw err;
  }
}

async function cacheFirstRefresh(request, event) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request);
  const refresh = fetch(request).then((response) => {
    if (response.ok) cache.put(request, response.clone());
    return response;
  });
  if (cached) {
    event.waitUntil(refresh.catch(() => {}));
    return cached;
  }
  return refresh;
}

self.addEventListener('fetch', (event) => {
  const { request } = event;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;
  if (request.mode === 'navigate' || CODE.test(url.pathname)) {
    event.respondWith(networkFirst(request));
  } else if (ART.test(url.pathname)) {
    event.respondWith(cacheFirstRefresh(request, event));
  }
});
