/* ZENOVA Service Worker — Lightweight App Shell Cache */
const CACHE_NAME = 'zenova-shell-v1.4.0';
const APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './assets/icon.svg',
  './css/tokens.css',
  './css/base.css',
  './css/layout.css',
  './css/components.css',
  './css/effects.css',
  './css/views.css',
  './js/core/bus.js',
  './js/core/utils.js',
  './js/data/seed-library.js',
  './js/core/store.js',
  './js/core/audio-engine.js',
  './js/features/three-bars.js',
  './js/features/visualizer.js',
  './js/features/voice-assistant.js',
  './js/features/importer.js',
  './js/features/playlists.js',
  './js/features/ui-components.js',
  './js/views/home.js',
  './js/views/library.js',
  './js/views/cloud.js',
  './js/views/playlists-view.js',
  './js/views/visualizer-view.js',
  './js/views/voice-view.js',
  './js/views/settings-view.js',
  './js/app.js'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => cache.addAll(APP_SHELL))
      .then(() => self.skipWaiting())
      .catch(() => self.skipWaiting())
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Never intercept remote audio streams or external APIs (let browser handle range requests & CORS)
  if (url.origin !== self.location.origin) return;
  if (/\.(mp3|wav|flac|m4a|ogg|aac)$/i.test(url.pathname)) return;

  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req).then((res) => {
        if (res && res.status === 200 && res.type === 'basic') {
          const clone = res.clone();
          caches.open(CACHE_NAME).then((cache) => cache.put(req, clone));
        }
        return res;
      }).catch(() => cached);
      return cached || networkFetch;
    })
  );
});
