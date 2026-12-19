/* Mat Log service worker.
   App files are network-first: online you always get the latest version,
   offline you get the last cached copy.
   Your training data lives in localStorage and is never touched here. */
const CACHE = 'matlog-v14';
const CORE = [
  './', './index.html', './manifest.webmanifest', './css/app.css?v=14',
  './js/data.js?v=14', './js/catalogue.js?v=14', './js/routes.js?v=14', './js/development.js?v=14', './js/intelligence.js?v=14', './js/store.js?v=14', './js/analytics.js?v=14', './js/charts.js?v=14',
  './js/ui.js?v=14', './js/screens.js?v=14', './js/tools.js?v=14', './js/rounds.js?v=14', './js/sessions.js?v=14', './js/logger.js?v=14', './js/journey.js?v=14', './js/coach.js?v=14', './js/home.js?v=14', './js/main.js?v=14',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/icon.svg',
];

self.addEventListener('install', e => {
  e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).then(() => self.skipWaiting()));
});

self.addEventListener('activate', e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => /^matlog-v[0-9]+$/.test(k) && k !== CACHE).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

const sameOrigin = url => new URL(url).origin === self.location.origin;

self.addEventListener('fetch', e => {
  const req = e.request;
  if (req.method !== 'GET') return;

  if (req.mode === 'navigate' || sameOrigin(req.url)) {
    e.respondWith(
      fetch(req)
        .then(res => {
          if (res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then(c => c.put(req.mode === 'navigate' ? './index.html' : req, copy));
          }
          return res;
        })
        .catch(() => caches.match(req.mode === 'navigate' ? './index.html' : req, { ignoreSearch: req.mode === 'navigate' }))
    );
    return;
  }
});
