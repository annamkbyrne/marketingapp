// Worked example: service worker with per-route strategies (docs/02, MDN "Using Service Workers").
const VERSION = "v1";
const SHELL = `shell-${VERSION}`;
const PAGES = `pages-${VERSION}`;
const SHELL_FILES = ["./", "index.html", "app.js", "offline.html", "manifest.webmanifest", "icons/icon-192.png"];

const NAV_TIMEOUT_MS = 3000; // wait this long for the network, then use the cached page

self.addEventListener("install", (event) => {
  // Take over at once. Safe because pages are network-first, so a deploy is never hidden behind cached HTML.
  self.skipWaiting();
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)));
});

self.addEventListener("activate", (event) => {
  const keep = new Set([SHELL, PAGES, "downloads"]);
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (!keep.has(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  const url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin) return;
  // Never cache server responses for the console, APIs or login.
  if (url.pathname.includes("/api/") || url.pathname.includes("/agents/") || url.pathname.includes("/login/")) return;

  if (req.mode === "navigate") {
    // Network-first for pages (a deploy shows on the next visit), 3 s timeout, then the cached page, then the offline page.
    event.respondWith((async () => {
      const cache = await caches.open(PAGES);
      const network = fetch(req).then((res) => {
        if (res.ok) event.waitUntil(cache.put(req, res.clone()));
        return res;
      }).catch(() => null);
      let timer;
      const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve("timeout"), NAV_TIMEOUT_MS); });
      const first = await Promise.race([network, timeout]);
      clearTimeout(timer);
      if (first && first !== "timeout") return first; // network answered in time
      const cached = await cache.match(req) ?? await caches.match(req);
      if (cached) { event.waitUntil(network); return cached; } // failed or slow: use the cached page
      if (first === "timeout") { const late = await network; if (late) return late; } // nothing cached: keep waiting
      return (await caches.match("offline.html")) ?? Response.error();
    })());
    return;
  }
  // Static assets: cache first, then network.
  event.respondWith(caches.match(req).then((hit) => hit ?? fetch(req)));
});
