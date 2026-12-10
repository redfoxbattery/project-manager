/* done service worker: lets the app start offline.
   The page itself is always fetched fresh when online (so a new upload shows up straight away)
   and the last copy is used when offline. Google sign-in and Drive requests are never touched. */
const CACHE = 'pm-shell-v2';
const SHELL = ['./', 'index.html', 'manifest.webmanifest', 'icon-192.png', 'icon-512.png', 'icon-maskable-192.png', 'icon-maskable-512.png'];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => Promise.all(SHELL.map(u => c.add(new Request(u, { cache: 'reload' })).catch(() => { })))).then(() => self.skipWaiting()));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== self.location.origin) return;
  const isPage = req.mode === 'navigate' || /(\/|index\.html)$/.test(url.pathname);
  e.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const fresh = async () => {
      const r = await fetch(req, { cache: 'no-cache' });
      if (r && r.ok) cache.put(isPage ? 'index.html' : req, r.clone()).catch(() => { });
      return r;
    };
    if (isPage) {
      try {
        return await Promise.race([fresh(), new Promise((_, rej) => setTimeout(() => rej(new Error('slow')), 4000))]);
      } catch (err) {
        return (await cache.match('index.html')) || (await cache.match('./')) || Response.error();
      }
    }
    const hit = await cache.match(req);
    const net = fresh().catch(() => hit);
    return hit || net;
  })());
});
