---
name: service-workers-and-offline
description: "Write the service worker: caching per route, offline fallback, saved downloads and safe updates. Use when touching sw.js or anything offline."
user-invocable: false
metadata:
  roster-id: S23
  used-by: "mobile-pwa-expert, frontend-engineer, performance-engineer"
---
# Service workers and offline caching

- Register `/sw.js` at scope `/`; `install` precaches the versioned app shell (`event.waitUntil`); `activate` deletes old caches; `fetch` routes requests.
- Strategies: app shell precache; content pages and `/content/index.json` stale-while-revalidate; images cache-first with a cap; downloads network-only unless the user taps "Save for offline" (then `downloads` cache); **`/api/*`, `/console/*`, login: network-only, never cached**; uncached navigation offline → `/offline/`.
- Updates: when a new worker is waiting, show "New version ready. Refresh"; call `skipWaiting()` only on tap. Every approved agent change redeploys, so this flow runs often.
- Serve `/sw.js` with `Cache-Control: no-cache`.
- Call `navigator.storage.persist()` after install; the device is a cache, content can always be re-fetched.
