# Service workers (MDN) and iOS behavior (WebKit)

Sources (read 2026-11-29):
- https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
- https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- https://webkit.org/blog/14403/updates-to-storage-policy/

## Service worker lifecycle (MDN)
- Register with `navigator.serviceWorker.register('/sw.js')`. The `scope` defaults to the directory the worker is in. Registration fails outside a secure context (HTTPS or localhost), with a wrong path or origin, or with a scope wider than allowed.
- **install**: "the first event fired", used to populate offline caches. Wrap the work in `event.waitUntil(...)` so installation waits for it.
- **activate**: fires after install (or after old pages close, during an update). Use it for clean-up: `caches.keys()`, then `caches.delete()` for every cache not in the current version list.
- **fetch**: fires for every controlled request. Answer with `event.respondWith(...)`.
- Cache-first pattern: `caches.match(request)` falls back to `fetch(request)`. The fuller version does `cache.put(request, response.clone())`, because a response body can only be read once.
- Updates: the new worker installs in the background and waits until every page controlled by the old one closes. `self.skipWaiting()` activates it immediately, and `clients.claim()` takes over pages that are already open.

## iOS (WebKit)
- **iOS/iPadOS 16.4** added Web Push for Home Screen web apps, the Badging API and Manifest ID. Push works only after Add to Home Screen, with permission requested from a user gesture.
- Storage (Safari 17 / iOS 17): data is evicted when the overall quota is exceeded, under storage pressure, or after no user interaction for some time. Eviction is per origin. `navigator.storage.persist()` is supported. WebKit grants it "based on heuristics like whether the website is opened as a Home Screen Web App".
- ITP's 7-day cap on script-writable storage counts days of use in Safari. Home Screen web apps keep their own counter.

## Our cache plan (docs/02)
| Request | Strategy |
|---|---|
| App shell | Precache at install, versioned |
| Pages and `/content/index.json` | Stale-while-revalidate |
| Images | Cache-first, capped |
| Downloads | Network-only, unless the user taps "Save for offline" (then the `downloads` cache) |
| `/api/*`, `/console/*`, `/login/` | **Network only, never cached** |
| Navigation offline, not cached | `/offline/` |
