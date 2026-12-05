const cacheName = 'blind-history-part1-v1';
const baseFiles = [
  './', './index.html', './style.css', './app.js', './catalogue.js', './speech.js',
  './sounds.js', './sources.js', './manifest.webmanifest', './assets/meketre.jpg',
  './assets/icon.svg', './assets/icon-192.png', './assets/icon-512.png', './audio/credits.json',
  ...Array.from({ length: 13 }, (_, i) => './chapters/' + String(i + 1).padStart(2, '0') + '.txt')
];

self.addEventListener('install', event => {
  event.waitUntil((async () => {
    const response = await fetch('./audio/credits.json', { cache: 'reload' });
    if (!response.ok) throw new Error('Missing audio credits');
    const credits = await response.json();
    const cache = await caches.open(cacheName);
    await cache.addAll([...baseFiles, ...credits.map(credit => './' + credit.file)].map(file => new Request(new URL(file, self.location), { cache: 'reload' })));
    await self.skipWaiting();
  })());
});

self.addEventListener('activate', event => {
  event.waitUntil((async () => {
    for (const key of await caches.keys()) {
      if (key !== cacheName && key.startsWith('blind-history-part1-')) await caches.delete(key);
    }
    await self.clients.claim();
  })());
});

self.addEventListener('fetch', event => {
  const { request } = event;
  if (request.method !== 'GET' || new URL(request.url).origin !== self.location.origin) return;
  event.respondWith((async () => {
    const cache = await caches.open(cacheName);
    const cached = await cache.match(request);
    if (cached) return cached;
    try {
      return await fetch(request);
    } catch (error) {
      if (request.mode === 'navigate') return (await cache.match(new URL('./', self.location))) || Response.error();
      throw error;
    }
  })());
});
