// Service Worker for ScoreCat Analytics PWA
const CACHE_NAME = "scorecat-v2";
const ASSETS = [
  "/index.html",
  "/styles.css",
  "/app.js",
  "/data.js",
  "/minichart.js",
  "/csvparse.js",
  "/storage.js",
  "/fetcher.js",
  "/manifest.json",
  "/icon-192.png",
  "/icon-512.png",
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS))
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(keys.filter((k) => k !== CACHE_NAME).map((k) => caches.delete(k)))
    )
  );
  self.clients.claim();
});

self.addEventListener("fetch", (event) => {
  // Network-first for API/proxy calls, cache-first for app assets
  if (event.request.url.includes("/proxy") || event.request.url.includes("scorecatonline")) {
    event.respondWith(
      fetch(event.request).catch(() => caches.match(event.request))
    );
  } else {
    event.respondWith(
      caches.match(event.request).then((cached) => cached || fetch(event.request))
    );
  }
});
