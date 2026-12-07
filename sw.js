/* Iron Log service worker: offline support.
   Bump VERSION whenever you change any file so clients pick up the new cache. */
const VERSION = "iron-log-v3";
const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./icons/icon.svg",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./icons/apple-touch-icon.png",
  "./css/app.css",
  "./css/quicklog.css",
  "./js/pixel.js",
  "./js/juice.js",
  "./js/app.js",
  "./js/flows/common.js",
  "./js/session.js",
  "./js/flows/weighted.js",
  "./js/quicklog.js"
];

self.addEventListener("install", e => {
  e.waitUntil(caches.open(VERSION).then(c => c.addAll(ASSETS)).then(() => self.skipWaiting()));
});

self.addEventListener("activate", e => {
  e.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(k => k !== VERSION).map(k => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", e => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  // Network first (always fresh when online), cache as offline fallback.
  e.respondWith(
    fetch(req)
      .then(res => {
        if (res.ok) { const copy = res.clone(); caches.open(VERSION).then(c => c.put(req.mode === "navigate" ? "./index.html" : req, copy)); }
        return res;
      })
      .catch(() => caches.match(req.mode === "navigate" ? "./index.html" : req, {ignoreSearch: true}))
  );
});
