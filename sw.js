// Raise VERSION (here and in app.js) with every release so installed copies pick up the new files.
const VERSION = '2.0.2';
const CACHE = 'dhunn-' + VERSION;
const FILES = ['./', 'index.html', 'style.css', 'app.js', 'store.js', 'player.js', 'tags.js', 'cloud.js', 'lib.js', 'search.js', 'mixes.js',
  'palette.js', 'wave.js', 'lyrics.js', 'importers.js', 'manifest.webmanifest', 'fonts/anek-latin.woff2', 'fonts/anek-latin-ext.woff2',
  'icons/icon-180.png', 'icons/icon-192.png', 'icons/icon-512.png'];
// Hindi and Gujarati letters are kept once they are first needed.
const LATER = /\/fonts\/anek-(devanagari|gujarati)\.woff2$/;

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(FILES.map(f => new Request(f, { cache: 'reload' })))));
});
self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(ks => Promise.all(ks.filter(k => k.startsWith('dhunn-') && k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});
self.addEventListener('message', e => { if (e.data === 'update') self.skipWaiting(); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== location.origin) return;
  const key = e.request.mode === 'navigate' ? 'index.html' : e.request;
  e.respondWith(caches.open(CACHE).then(async c => {
    const hit = await c.match(key, { ignoreSearch: true });
    if (hit) return hit;
    const r = await fetch(e.request);
    if (r.ok && LATER.test(u.pathname)) c.put(e.request, r.clone());
    return r;
  }));
});
