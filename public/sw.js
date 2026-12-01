// The Solo Journal service worker. Strategy table: docs/design/pwa-spec.md.
// Bump VERSION when the precache list or a caching rule changes; hashed /_astro/* files are cached at runtime.
const VERSION = "v4";
const SHELL = `shell-${VERSION}`;
const PAGES = `pages-${VERSION}`;
const ASSETS = `assets-${VERSION}`;
const PAGEFIND = `pagefind-${VERSION}`;
const FONTS = `fonts-${VERSION}`;
const DOWNLOADS = "downloads"; // user-saved files; not versioned so a deploy never wipes them
const KEEP = new Set([SHELL, PAGES, ASSETS, PAGEFIND, FONTS, DOWNLOADS]);
const SHELL_FILES = [
  "/", "/library/", "/resources/", "/offline/", "/manifest.webmanifest",
  "/icons/icon-192.png", "/icons/icon-512.png", "/icons/apple-touch-icon-180.png",
];
const MAX_ASSETS = 80;
const MAX_PAGES = 60;
const MAX_PAGEFIND = 150;
const NAV_TIMEOUT_MS = 3000; // navigations: wait this long for the network, then fall back to the cached page
const MAX_FONTS = 24; // Fraunces + Inter, a few weights/subsets; separate cache so fonts never evict JS/CSS from ASSETS

self.addEventListener("install", (event) => {
  // Take over at once. Safe because pages are network-first (a deploy is never hidden behind cached HTML)
  // and hashed /_astro/* assets are immutable, so an open page and its assets can't mismatch.
  self.skipWaiting();
  event.waitUntil(caches.open(SHELL).then((c) => c.addAll(SHELL_FILES)));
});

self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    for (const k of await caches.keys()) if (!KEEP.has(k)) await caches.delete(k);
    await self.clients.claim();
  })());
});

self.addEventListener("message", (event) => {
  const data = event.data;
  if (data === "skipWaiting" || (data && data.type === "skipWaiting")) { self.skipWaiting(); return; }
  if (data && data.type === "save-for-offline" && typeof data.url === "string") {
    event.waitUntil(saveForOffline(data.url, event.source));
  }
  if (data && data.type === "remove-from-offline" && typeof data.url === "string") {
    event.waitUntil(caches.open(DOWNLOADS).then((c) => c.delete(new URL(data.url, self.location.origin).pathname)));
  }
});

async function saveForOffline(rawUrl, source) {
  let ok = false;
  try {
    const url = new URL(rawUrl, self.location.origin);
    if (url.origin === self.location.origin && url.pathname.startsWith("/files/")) {
      const res = await fetch(url.pathname, { credentials: "same-origin" });
      if (res.ok) { await (await caches.open(DOWNLOADS)).put(url.pathname, res); ok = true; }
    }
  } catch { /* offline or blocked: report failure below */ }
  if (source) source.postMessage({ type: "save-for-offline-result", url: rawUrl, ok });
}

function isExcluded(url) {
  const p = url.pathname;
  return p === "/api" || p.startsWith("/api/") || p === "/agents" || p.startsWith("/agents/") || p.startsWith("/console/") || p.startsWith("/login");
}

async function trim(cache, max) {
  const keys = await cache.keys();
  for (let i = 0; i < keys.length - max; i++) await cache.delete(keys[i]);
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);
  if (url.origin !== self.location.origin) return; // never touch cross-origin (Supabase auth, etc.)
  if (req.headers.has("authorization")) return;     // any authenticated request: network only, never cached
  if (isExcluded(url)) return;                      // /api, /agents, /console, /login: network only, never cached

  if (url.pathname.startsWith("/files/")) {
    // Network-only unless saved via "save-for-offline".
    event.respondWith((async () => {
      try { return await fetch(req); }
      catch { return (await (await caches.open(DOWNLOADS)).match(url.pathname)) || Response.error(); }
    })());
    return;
  }

  if (req.mode === "navigate") {
    event.respondWith(navigation(event, req, url));
    return;
  }

  // Self-hosted web fonts (@fontsource files are emitted as hashed /_astro/*.woff2|woff): cache-first on first use,
  // own capped cache. Not precached: the hashed names are unknown to this file. Pages use font-display: swap.
  if (/\.(woff2?|ttf|otf)$/i.test(url.pathname) && (url.pathname.startsWith("/_astro/") || url.pathname.startsWith("/fonts/"))) {
    event.respondWith(cacheFirst(req, FONTS, MAX_FONTS));
    return;
  }
  // Hashed build output never changes under the same URL: cache-first.
  if (url.pathname.startsWith("/_astro/")) {
    event.respondWith(cacheFirst(req, ASSETS));
    return;
  }
  // Unhashed static files (scripts, icons, fonts) can change on deploy: stale-while-revalidate.
  if (url.pathname.startsWith("/scripts/") || url.pathname.startsWith("/icons/") || url.pathname.startsWith("/fonts/")) {
    event.respondWith(staleWhileRevalidate(event, req, ASSETS));
    return;
  }

  // Search index chunks: stale-while-revalidate so search keeps working offline once it has been used.
  if (url.pathname.startsWith("/pagefind/")) {
    event.respondWith(staleWhileRevalidate(event, req, PAGEFIND, MAX_PAGEFIND));
    return;
  }

  if (url.pathname === "/content/index.json" || url.pathname === "/manifest.webmanifest") {
    event.respondWith(staleWhileRevalidate(event, req, PAGES));
  }
  // anything else: default browser behaviour
});

// Navigations are network-first: a deploy shows up on the next visit. The cache is only the offline/slow-network fallback.
async function navigation(event, req, url) {
  const cache = await caches.open(PAGES);
  // Ignore the query string so "/?source=pwa" matches "/".
  const key = url.origin + url.pathname;
  // "/library/?type=articles" must match the cached "/library/" page (filters run in the page), so the filter links work offline.
  const opts = url.pathname === "/library/" ? { ignoreSearch: true } : undefined;
  const lookup = async () => (await cache.match(key, opts)) || (await caches.match(key, opts));

  const network = fetch(req).then((res) => {
    if (res.ok && res.type === "basic" && !res.redirected) {
      event.waitUntil(cache.put(key, res.clone()).then(() => trim(cache, MAX_PAGES)));
    }
    return res;
  }).catch(() => null);

  let timer;
  const timeout = new Promise((resolve) => { timer = setTimeout(() => resolve("timeout"), NAV_TIMEOUT_MS); });
  const first = await Promise.race([network, timeout]);
  clearTimeout(timer);

  if (first && first !== "timeout") return first; // network answered in time: it wins
  const cached = await lookup();
  if (cached) { event.waitUntil(network); return cached; } // failed or slow: cached page; a slow fetch still refreshes the cache
  if (first === "timeout") { const late = await network; if (late) return late; } // nothing cached: keep waiting rather than show "offline"
  return (await caches.match("/offline/")) || Response.error();
}

async function staleWhileRevalidate(event, req, name, max) {
  const cache = await caches.open(name);
  const cached = await cache.match(req);
  const network = fetch(req).then((res) => { if (res.ok) { event.waitUntil(cache.put(req, res.clone()).then(() => max && trim(cache, max))); } return res; }).catch(() => null);
  if (cached) { event.waitUntil(network); return cached; }
  return (await network) || Response.error();
}

async function cacheFirst(req, name, max = MAX_ASSETS) {
  const cache = await caches.open(name);
  const hit = await cache.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok && res.type === "basic") { await cache.put(req, res.clone()); await trim(cache, max); }
  return res;
}
