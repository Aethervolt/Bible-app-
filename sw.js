// KJV Bible — Offline Service Worker (GitHub Pages Ready)
// Place this file in the same folder as your index.html

const CACHE_NAME = "kjv-bible-offline-v1";
const APP_SHELL = [
  "./",
  "./index.html"
];

self.addEventListener("install", event => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(cache => {
      return cache.addAll(APP_SHELL).catch(() => {});
    })
  );
  self.skipWaiting();
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys().then(keys =>
      Promise.all(
        keys
          .filter(key => key !== CACHE_NAME)
          .map(key => caches.delete(key))
      )
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", event => {
  const req = event.request;
  if (req.method !== "GET") return;

  const url = new URL(req.url);

  // Cache-first for KJV Bible book JSON files (CDN + fallback API)
  const isBibleData =
    url.hostname.includes("cdn.jsdelivr.net") ||
    url.hostname.includes("api.getbible.net");

  if (isBibleData) {
    event.respondWith(
      caches.open(CACHE_NAME).then(cache =>
        cache.match(req).then(cached => {
          if (cached) return cached;
          return fetch(req)
            .then(networkRes => {
              if (networkRes && networkRes.ok) {
                cache.put(req, networkRes.clone());
              }
              return networkRes;
            })
            .catch(() => cached);
        })
      )
    );
    return;
  }

  // Network-first with offline cache fallback for the app shell (index.html & same-origin assets)
  if (url.origin === self.location.origin) {
    event.respondWith(
      fetch(req)
        .then(networkRes => {
          if (networkRes && networkRes.ok) {
            const copy = networkRes.clone();
            caches.open(CACHE_NAME).then(cache => cache.put(req, copy));
          }
          return networkRes;
        })
        .catch(() =>
          caches.match(req).then(cached => cached || caches.match("./index.html"))
        )
    );
  }
});