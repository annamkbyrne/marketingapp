// Worked example: service worker with per-route strategies (docs/02, MDN "Using Service Workers").
const VERSION = "v1";
const SHELL = `shell-${VERSION}`;
const PAGES = `pages-${VERSION}`;
const SHELL_FILES = ["./", "index.html", "app.js", "offline.html", "manifest.webmanifest", "icons/icon-192.png"];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)));
});

self.addEventListener("activate", (event) => {
  const keep = new Set([SHELL, PAGES, "downloads"]);
  event.waitUntil(caches.keys().then((keys) => Promise.all(keys.filter((k) => !keep.has(k)).map((k) => caches.delete(k)))));
});

self.addEventListener("message", (event) => {
  if (event.data === "skipWaiting") self.skipWaiting(); // only when the user taps "Refresh"
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  // Never cache server responses for the console, APIs or login.
  if (url.pathname.includes("/api/") || url.pathname.includes("/console/") || url.pathname.includes("/login/")) return;

  if (req.mode === "navigate") {
    // Stale-while-revalidate for pages, offline page as last resort.
    event.respondWith((async () => {
      const cache = await caches.open(PAGES);
      const cached = await cache.match(req) ?? await caches.match(req);
      const network = fetch(req).then((res) => { if (res.ok) cache.put(req, res.clone()); return res; }).catch(() => null);
      return cached ?? (await network) ?? (await caches.match("offline.html"));
    })());
    return;
  }
  // Static assets: cache first, then network.
  event.respondWith(caches.match(req).then((hit) => hit ?? fetch(req)));
});
