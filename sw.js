self.addEventListener('install', function (event) {
  self.skipWaiting();
});

self.addEventListener('activate', function (event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('fetch', function (event) {
  // Always fetch live data from the network (never serve stale POS stock/prices)
  event.respondWith(fetch(event.request));
});