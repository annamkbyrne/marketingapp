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
- Strategies: app shell precache; page navigations network-first with a 3 s timeout, then the cached page (and `/offline/` if the page was never cached); `/content/index.json` stale-while-revalidate; hashed `/_astro/*` assets and fonts cache-first with a cap; downloads network-only unless the user taps "Save for offline" (then `downloads` cache); **`/api/*`, `/agents/*`, login: network-only, never cached**.
- Updates: call `skipWaiting()` on `install` and `clients.claim()` on `activate`, so a new worker takes over at once. This is safe because pages are network-first (a deploy is never hidden behind cached HTML) and hashed assets never change under the same URL. Stale-while-revalidate pages plus a worker that waited for a tap showed the owner the old design after a deploy. Every approved agent change redeploys, so updates must not wait on a tap.
- Update toast: on `controllerchange` (not on the first install) show "New version ready" with a reload button only. Never force a reload, because it could cut someone off mid-read or mid-form.
- Serve `/sw.js` with `Cache-Control: no-cache`.
- Call `navigator.storage.persist()` after install; the device is a cache, content can always be re-fetched.
