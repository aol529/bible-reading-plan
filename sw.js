// Offline support. The site itself: network first, so a deploy shows at once,
// with the last copy kept for when there's no connection. Scripture from
// bible-api.com never changes, so a saved chapter is used straight away.
const SHELL = 'brp-shell-v1', BIBLE = 'brp-bible', FONTS = 'brp-fonts';

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const cache = await caches.open(SHELL);
    const page = await fetch('./', {cache: 'no-cache'});
    const html = await page.clone().text();
    await cache.put('./', page);
    const assets = [...html.matchAll(/(?:src|href)="([^"]+\?v=[0-9a-f]+)"/g)].map(m => m[1]);
    await cache.addAll([...new Set([...assets, 'manifest.json', 'img/icon/icon-192.png'])]);
  })());
  self.skipWaiting();
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const name of await caches.keys()) if (name.startsWith('brp-shell-') && name !== SHELL) await caches.delete(name);
    await self.clients.claim();
  })());
});

async function networkFirst(request) {
  const cache = await caches.open(SHELL);
  try {
    const response = await fetch(request);
    if (response.ok) cache.put(request.mode === 'navigate' ? './' : request, response.clone());
    return response;
  } catch (e) {
    const hit = request.mode === 'navigate' ? await cache.match('./') : await cache.match(request);
    if (hit) return hit;
    throw e;
  }
}

async function cacheFirst(request, name) {
  const cache = await caches.open(name);
  const hit = await cache.match(request);
  if (hit) return hit;
  const response = await fetch(request);
  if (response.ok) cache.put(request, response.clone());
  return response;
}

self.addEventListener('fetch', event => {
  const request = event.request;
  if (request.method !== 'GET') return;
  const url = new URL(request.url);
  if (url.origin === location.origin) {
    if (url.pathname.endsWith('/sw.js')) return;
    event.respondWith(networkFirst(request));
  } else if (url.hostname === 'bible-api.com') {
    event.respondWith(cacheFirst(request, BIBLE));
  } else if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    event.respondWith(cacheFirst(request, FONTS));
  }
});
