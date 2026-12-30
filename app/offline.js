'use strict';
const cacheName = 'open-showing-static-v3-' + self.registration.scope;
const files = [
  'community.html',
  'community.css',
  'community.js',
  'audience.js',
  'samples.js',
  'engine.js',
  'app.js',
  'style.css',
  'index.html',
  'cinema.webmanifest',
  ...[
    'mark.svg',
    'app.png',
    'small.png',
    'display.ttf',
    'sans.ttf',
    'bold.ttf',
    'tide.svg',
    'coast.svg',
    'pines.svg',
    'orbit.svg',
    'space.svg',
    'forest.svg',
    'sound.svg',
    'grain.svg',
  ].map((n) => 'assets/' + n),
];
const urls = files.map((f) => new URL(f, self.registration.scope).href);
self.addEventListener('install', (e) => e.waitUntil(caches.open(cacheName).then((c) => c.addAll(urls))));
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()));
self.addEventListener('fetch', (e) => {
  const url = new URL(e.request.url);
  url.hash = '';
  if (e.request.method === 'GET' && urls.includes(url.href))
    e.respondWith(
      caches
        .open(cacheName)
        .then((c) => c.match(url.href))
        .then((r) => r || fetch(e.request)),
    );
});
