// Offline support: keeps a copy of the app so it opens without a connection. Network first.
var CACHE = 'ice-age-by-ear-v1';
self.addEventListener('install', function (e) { e.waitUntil(caches.open(CACHE).then(function (c) { return c.addAll(['./', './index.html']); })); self.skipWaiting(); });
self.addEventListener('activate', function (e) { e.waitUntil(self.clients.claim()); });
self.addEventListener('fetch', function (e) {
  if (e.request.method !== 'GET') return;
  // Leave audio alone: Safari needs range requests to go straight to the network.
  if (e.request.headers.has('range') || /\.mp3$/i.test(new URL(e.request.url).pathname)) return;
  e.respondWith(fetch(e.request).then(function (r) { var copy = r.clone(); caches.open(CACHE).then(function (c) { c.put(e.request, copy); }); return r; })
    .catch(function () { return caches.match(e.request).then(function (m) { return m || caches.match('./index.html'); }); }));
});
