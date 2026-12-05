// Offline support: keeps a copy of the app so it opens without a connection. Network first for the page; sounds are kept once fetched.
// Only this app's own old caches (names starting vas-) are removed: other apps' caches are not touched.
var CACHE = 'vas-35509eabb6', SND = 'vas-sounds-v1';
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(['./', './index.html']); })); self.skipWaiting(); });
self.addEventListener('activate', function (e) {
  e.waitUntil(caches.keys().then(function (ks) { return Promise.all(ks.filter(function (k) { return k.indexOf('vas-') === 0 && k !== CACHE && k !== SND; }).map(function (k) { return caches.delete(k); })); }).then(function () { return self.clients.claim(); }));
});
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET' || e.request.headers.has('range')) return;
  var p = new URL(e.request.url).pathname;
  if (/\/(snd|clips)\/.+\.mp3$/i.test(p)) {
    e.respondWith(caches.open(SND).then(function (c) { return c.match(e.request).then(function (m) { return m || fetch(e.request).then(function (r) { if (r.ok) c.put(e.request, r.clone()); return r; }); }); }));
    return;
  }
  if (/\.mp3$/i.test(p)) return;
  e.respondWith(fetch(e.request).then(function (r) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); return r; })
    .catch(function () { return caches.match(e.request).then(function (m) { return m || caches.match('./index.html'); }); }));
});
