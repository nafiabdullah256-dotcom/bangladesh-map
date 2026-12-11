// Service Worker: বাংলাদেশের ৬৪ জেলার ইন্টারেক্টিভ মানচিত্র (Full Offline PWA)
const CACHE_NAME = 'bd-map-pwa-v3';
const RUNTIME_CACHE = 'bd-map-runtime-v3';

const PRECACHE_URLS = [
  './',
  './index.html',
  './manifest.json',
  './icon.svg',
  './upazila_info.json',
  './attractions_info.json',
  './transport_data.json',
  './local_transport_data.json',
  './fare_config.json',
  './travel_logistics_data.json',
  './upazila_travel_specials.json'
];

// Install: Precache core app shell & all local JSON datasets
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => Promise.allSettled(PRECACHE_URLS.map((url) => cache.add(url))))
      .then(() => self.skipWaiting())
  );
});

// Activate: Clean up older cache versions immediately
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k !== CACHE_NAME && k !== RUNTIME_CACHE)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

// Fetch: Offline-resilient caching for both local files & external map/CDN assets (GeoJSON, D3, Tailwind, Fonts)
self.addEventListener('fetch', (event) => {
  const req = event.request;
  if (req.method !== 'GET') return;

  const url = new URL(req.url);

  // 1. Same-origin app & JSON data: Network-first with instant cache fallback (keeps fare updates fresh when online, 100% works offline)
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then((resp) => {
          if (resp && resp.ok) {
            const copy = resp.clone();
            caches.open(CACHE_NAME).then((cache) => cache.put(req, copy));
          }
          return resp;
        })
        .catch(() => caches.match(req, { ignoreSearch: true }).then((cached) => cached || caches.match('./index.html')))
    );
    return;
  }

  // 2. External static map assets (GeoJSON, TopoJSON, D3, Tailwind CDN, Google Fonts): Stale-While-Revalidate / Cache-First
  event.respondWith(
    caches.match(req).then((cached) => {
      const networkFetch = fetch(req)
        .then((resp) => {
          if (resp && (resp.ok || resp.type === 'opaque')) {
            const copy = resp.clone();
            caches.open(RUNTIME_CACHE).then((cache) => cache.put(req, copy));
          }
          return resp;
        })
        .catch(() => cached);
      return cached || networkFetch;
    })
  );
});
