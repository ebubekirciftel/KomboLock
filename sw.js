/* KomboLock service worker: çevrimdışı çalışma. VERSION, stamp betiğiyle güncellenir. */
var VERSION = 'v220a1';
var CACHE = 'kombolock-' + VERSION;   // eski 'kodgunu-' önbellekleri activate'te silinir
var ASSETS = [
  './', 'index.html', 'manifest.webmanifest',
  'styles.css?v=' + VERSION, 'config.js?v=' + VERSION, 'core.js?v=' + VERSION, 'puzzles.js?v=' + VERSION, 'app.js?v=' + VERSION,
  'Outfit.ttf', 'icon-192.png', 'icon-512.png', 'maskable-512.png', 'apple-touch-icon.png', 'wordmark.svg', 'favicon-32.png'
];
self.addEventListener('install', function (e) {
  e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(ASSETS.map(function (u) { return new Request(u, { cache: 'reload' }); })); }).then(function () { return self.skipWaiting(); }));
});
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (keys) {
    return Promise.all(keys.filter(function (k) { return (k.indexOf('kodgunu-') === 0 || k.indexOf('kombolock-') === 0) && k !== CACHE; }).map(function (k) { return caches.delete(k); }));
  }).then(function () { return self.clients.claim(); }));
});
function timeout(ms) { return new Promise(function (_, rej) { setTimeout(function () { rej(new Error('timeout')); }, ms); }); }
self.addEventListener('fetch', function (e) {
  var req = e.request;
  if (req.method !== 'GET' || new URL(req.url).origin !== self.location.origin) return;
  if (req.mode === 'navigate') {
    // Sayfa: önce ağ (güncel sürüm için, 3 sn sınır), olmazsa önbellek.
    e.respondWith(Promise.race([fetch(req, { cache: 'no-cache' }), timeout(3000)]).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put('index.html', copy); }); }
      return res;
    }).catch(function () {
      return caches.match('index.html', { cacheName: CACHE }).then(function (r) { return r || caches.match('./'); });
    }));
    return;
  }
  // Diğer dosyalar: önce önbellek.
  e.respondWith(caches.match(req).then(function (hit) {
    return hit || fetch(req).then(function (res) {
      if (res && res.ok) { var copy = res.clone(); caches.open(CACHE).then(function (c) { c.put(req, copy); }); }
      return res;
    });
  }));
});
