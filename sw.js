/* Mat Log service worker.
   App files: network first, so you always get the latest version when online,
   and the cached copy offline. Everything needed to run is precached on install.
   Your training data lives in localStorage and is never touched here. */
const CACHE = 'matlog-3.0.0';
const PRECACHE = [
  './',
  './index.html',
  './manifest.webmanifest',
  './styles/app.css',
  './src/core/areas.js',
  './src/core/camps.js',
  './src/core/catalogue.js',
  './src/core/coach.js',
  './src/core/dates.js',
  './src/core/ops.js',
  './src/core/parse.js',
  './src/core/readiness.js',
  './src/core/schedule.js',
  './src/core/stats.js',
  './src/core/store.js',
  './src/main.js',
  './src/ui/app-state.js',
  './src/ui/debrief.js',
  './src/ui/drills.js',
  './src/ui/game.js',
  './src/ui/h.js',
  './src/ui/journey.js',
  './src/ui/kit.js',
  './src/ui/log.js',
  './src/ui/settings.js',
  './src/ui/today.js',
  './src/vendor/preact-htm.js',
  './fonts/barlow-condensed-latin-600-normal.woff2',
  './fonts/barlow-condensed-latin-700-normal.woff2',
  './fonts/barlow-latin-400-normal.woff2',
  './fonts/barlow-latin-500-normal.woff2',
  './fonts/barlow-latin-600-normal.woff2',
  './fonts/barlow-latin-700-normal.woff2',
  './fonts/big-shoulders-display-latin-800-normal.woff2',
  './fonts/big-shoulders-display-latin-900-normal.woff2',
  './icons/icon.svg',
  './icons/apple-touch-icon.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
];

self.addEventListener('install', e => {
  // 'reload' skips the HTTP cache, so an update never precaches a stale file from the previous version.
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(PRECACHE.map(u => new Request(u, { cache: 'reload' })))).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(caches.keys()
    .then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k))))
    .then(() => self.clients.claim()));
});

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  // Always revalidate (cheap 304s) so new and old modules are never mixed.
  e.respondWith(
    fetch(req, { cache: 'no-cache' })
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req.mode === 'navigate' ? './index.html' : req, copy)); }
        return res;
      })
      .catch(() => caches.match(req.mode === 'navigate' ? './index.html' : req, { ignoreSearch: true }))
  );
});
