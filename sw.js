/* Mat Log service worker.
   App files are network-first: online you always get the latest version,
   offline you get the last cached copy.
   Your training data lives in localStorage and is never touched here. */
const CACHE = 'matlog-v18';
const CORE = [
  './', './index.html', './manifest.webmanifest', './css/app.css?v=18',
  './js/data.js?v=18', './js/catalogue.js?v=18', './js/routes.js?v=18', './js/development.js?v=18', './js/intelligence.js?v=18', './js/web.js?v=18', './js/webview.js?v=18', './js/livetime.js?v=18', './js/career.js?v=18', './js/store.js?v=18', './js/analytics.js?v=18', './js/charts.js?v=18',
  './js/ui.js?v=18', './js/screens.js?v=18', './js/tools.js?v=18', './js/rounds.js?v=18', './js/sessions.js?v=18', './js/logger.js?v=18', './js/journey.js?v=18', './js/coach.js?v=18', './js/home.js?v=18', './js/main.js?v=18',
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
