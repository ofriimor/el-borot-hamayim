/* אל בורות המים — service worker: app shell + trail data offline. Personal data lives in localStorage/IndexedDB. */
const V = "ebh-1797888091";
const SHELL = ["/", "/trails", "/journal", "/profile", "/manifest.webmanifest", "/icons/icon-192.png", "/fonts/borot-400.woff2", "/fonts/borot-600.woff2", "/fonts/borot-800.woff2", "/fonts/numbers-400.woff2", "/fonts/numbers-600.woff2", "/fonts/numbers-800.woff2", "/brand/pack-512.png", "/data/trails.json", "/avatars/naomi-1.webp", "/avatars/naomi-2.webp", "/avatars/naomi-3.webp", "/avatars/naomi-4.webp", "/avatars/naomi-5.webp"];
self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(V).then((c) => c.addAll(SHELL).catch(() => {})).then(() => self.skipWaiting()));
});
self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // map tiles: let the browser cache handle them
  if (req.mode === "navigate") {
    e.respondWith(
      fetch(req)
        .then((r) => { const copy = r.clone(); caches.open(V).then((c) => c.put(req, copy)); return r; })
        .catch(() => caches.match(req).then((r) => r || caches.match("/")))
    );
    return;
  }
  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/fonts/") || url.pathname.startsWith("/brand/") || url.pathname.startsWith("/data/")) {
    e.respondWith(
      caches.match(req).then((hit) => {
        const net = fetch(req).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(V).then((c) => c.put(req, copy)); } return r; }).catch(() => hit);
        return url.pathname.startsWith("/data/") ? net.then((r) => r || hit) : hit || net;
      })
    );
  }
});
