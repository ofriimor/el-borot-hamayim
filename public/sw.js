/* אל בורות המים — service worker: app shell + trail data offline. Personal data lives in localStorage/IndexedDB. */
const V = "ebh-dev";
/** Stands for any trail in the two shells below; replaced with the real id when a trail is opened offline. */
const ANY = "ebh-any-trail";
const ANY_SEG = "ebh-any-segment";
const PAGES = ["/", "/trails", "/naomi", "/journal", "/journal/new", "/profile", "/social", "/privacy", "/credits", "/terms", "/contact", "/accessibility", `/trails/${ANY}`, `/walk/${ANY}`, `/trails/${ANY}/${ANY_SEG}`, `/walk/${ANY}/${ANY_SEG}`];
const FILES = ["/manifest.webmanifest", "/icons/icon-192.png", "/fonts/borot-400.woff2", "/fonts/borot-600.woff2", "/fonts/borot-800.woff2", "/fonts/numbers-400.woff2", "/fonts/numbers-600.woff2", "/fonts/numbers-800.woff2", "/brand/pack-512.png", "/brand/naomi.webp", "/brand/opening-phone-dawn.webp", "/brand/opening-phone-day.webp", "/brand/opening-wide-dawn.webp", "/brand/opening-wide-day.webp", "/data/trails.json", "/data/anecdotes.json", "/data/guide.json", "/avatars/naomi-1.webp", "/avatars/naomi-2.webp", "/avatars/naomi-3.webp", "/avatars/naomi-4.webp", "/avatars/naomi-5.webp"];
const STATIC = /^\/(_next\/static|icons|fonts|brand|avatars|data|maplibre)\//;
const PAGE_MS = 6000;

/** A page and the scripts and styles it needs, so it opens without a network. */
async function keepPage(c, path) {
  const r = await fetch(path, { cache: "no-cache" });
  if (!r.ok) return;
  await c.put(path, r.clone());
  const need = [...new Set((await r.text()).match(/\/_next\/static\/[^"'\\\s)]+\.(?:js|css|woff2)/g) || [])];
  await Promise.all(need.map(async (u) => (await c.match(u)) || c.add(u).catch(() => {})));
}
self.addEventListener("install", (e) => {
  e.waitUntil(
    caches
      .open(V)
      .then((c) => Promise.all([...PAGES.map((p) => keepPage(c, p).catch(() => {})), ...FILES.map((f) => c.add(f).catch(() => {}))]))
      .then(() => self.skipWaiting()),
  );
});
/** Lines already opened stay available after an update; they are fetched again whenever there is a network. */
async function carryLines(old) {
  const [from, to] = await Promise.all([caches.open(old), caches.open(V)]);
  for (const q of await from.keys()) {
    if (!new URL(q.url).pathname.startsWith("/data/geo/") || (await to.match(q))) continue;
    const r = await fetch(q).catch(() => from.match(q));
    if (r && r.ok) await to.put(q, r);
  }
}
self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches
      .keys()
      .then((ks) => Promise.all(ks.filter((k) => k !== V).map((k) => carryLines(k).catch(() => {}).then(() => caches.delete(k)))))
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("message", (e) => {
  const list = e.data && Array.isArray(e.data.keep) ? e.data.keep : [];
  const mine = list.filter((u) => typeof u === "string" && u.startsWith(location.origin + "/") && STATIC.test(new URL(u).pathname)).slice(0, 200);
  e.waitUntil(caches.open(V).then((c) => Promise.all(mine.map(async (u) => (await c.match(u)) || c.add(u).catch(() => {})))));
});

async function offlinePage(url) {
  const c = await caches.open(V);
  const path = url.pathname.replace(/(.)\/$/, "$1");
  const exact = await c.match(path);
  if (exact) return exact;
  const m = path.match(/^\/(trails|walk)\/([\w-]{1,80})(?:\/(\d{1,3}))?$/);
  const shell = m && (await c.match(`/${m[1]}/${ANY}${m[3] ? `/${ANY_SEG}` : ""}`));
  if (shell) return new Response((await shell.text()).replaceAll(ANY, m[2]).replaceAll(ANY_SEG, m[3] || ""), { headers: { "Content-Type": "text/html; charset=utf-8" } });
  // A hike's page is drawn from the device, but its address is only known to the app: go through the journal.
  const list = path.startsWith("/journal") ? "/journal" : path.startsWith("/social") ? "/social" : "/";
  return (await c.match(list)) ? Response.redirect(list) : Response.error();
}
async function page(req, url) {
  const slow = new AbortController();
  const t = setTimeout(() => slow.abort(), PAGE_MS);
  try {
    return await fetch(req, { signal: slow.signal });
  } catch {
    return offlinePage(url);
  } finally {
    clearTimeout(t);
  }
}
async function file(req, url) {
  const c = await caches.open(V);
  const hit = await c.match(req);
  const net = () =>
    fetch(req).then((r) => {
      if (r.ok) c.put(req, r.clone());
      return r;
    });
  // Built files never change under the same name; trail data is always asked for first.
  if (hit && !url.pathname.startsWith("/data/")) return hit;
  return net().catch(() => hit || Response.error());
}
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== location.origin) return; // map tiles: let the browser cache handle them
  if (req.mode === "navigate") e.respondWith(page(req, url));
  else if (STATIC.test(url.pathname)) e.respondWith(file(req, url));
});
