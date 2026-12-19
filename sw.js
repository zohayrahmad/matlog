/* Mat Log service worker.
   App files are network-first: online you always get the latest version,
   offline you get the last cached copy.
   Your training data lives in localStorage and is never touched here. */
const CACHE = 'matlog-v16';
const CORE = [
  './', './index.html', './manifest.webmanifest', './css/app.css?v=16',
  './js/data.js?v=16', './js/catalogue.js?v=16', './js/routes.js?v=16', './js/development.js?v=16', './js/intelligence.js?v=16', './js/web.js?v=16', './js/webview.js?v=16', './js/livetime.js?v=16', './js/store.js?v=16', './js/analytics.js?v=16', './js/charts.js?v=16',
  './js/ui.js?v=16', './js/screens.js?v=16', './js/tools.js?v=16', './js/rounds.js?v=16', './js/sessions.js?v=16', './js/logger.js?v=16', './js/journey.js?v=16', './js/coach.js?v=16', './js/home.js?v=16', './js/main.js?v=16',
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
