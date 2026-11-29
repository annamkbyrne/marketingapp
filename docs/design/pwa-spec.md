# PWA spec (Pip)

Files: `public/manifest.webmanifest`, `public/sw.js`, `public/offline/index.html`, `public/scripts/pwa.js`, `public/icons/*`.
Astro copies `public/` to the `dist/` root unchanged.

## Manifest
`id "/"`, `start_url "/?source=pwa"`, `scope "/"`, `display standalone`, name "The Solo Journal", short name "Solo Journal", theme `#f7f7f5` and background `#f7f7f5` (Sable's light header color; one manifest value, the pages' two theme-color metas handle light/dark). No `shortcuts` (no /downloads/ or /search/ pages; search is inside /library/).
Icons: `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (mark at scale 1.0, inside the safe circle), all rendered from Sable's SVG (visual-spec §4: open journal under a gold sun), plus `apple-touch-icon-180.png` linked from pages.
Screenshots are not set yet (Android's richer install UI wants them): add real ones once the visuals are final.

## Cache table (`sw.js`, VERSION `v2`)
| Request | Strategy | Cache |
|---|---|---|
| Install precache: `/`, `/library/`, `/resources/`, `/offline/`, `/manifest.webmanifest`, 3 icons | precache | `shell-v2` |
| Navigations (pages, `/library/<slug>/`) | stale-while-revalidate, query string ignored, fall back to `/offline/` | `pages-v2` (max 60) |
| `/content/index.json`, `/manifest.webmanifest` | stale-while-revalidate | `pages-v2` |
| `/_astro/*` (hashed) | cache-first | `assets-v2` (max 80) |
| `/scripts/*`, `/icons/*`, `/fonts/*` (unhashed) | stale-while-revalidate | `assets-v2` |
| `/pagefind/*` (search index, wasm, chunks) | stale-while-revalidate | `pagefind-v2` (max 150) |
| `/files/*` | network-only; served from `downloads` only if saved | `downloads` (not versioned) |
| `/api/*`, `/agents*`, `/console/*`, `/login*` | not intercepted, never cached | none |
| Any request with an `Authorization` header | not intercepted, never cached | none |
| Any cross-origin request (Supabase auth, etc.) | not intercepted | none |
| Non-GET | not intercepted | none |

Lifecycle: `activate` deletes every cache not in `{shell, pages, assets, pagefind, downloads}` and claims clients. `skipWaiting` runs only on a page message `{type:"skipWaiting"}`. Bump `VERSION` when the precache list changes (v2: added `/library/`, `/resources/` and the pagefind cache). The cache name `downloads` is fixed: `src/scripts/library.js` reads it for the saved badges. Only `basic`, non-redirected, 200 responses are stored.

Save for offline: page posts `{type:"save-for-offline", url:"/files/x.pdf"}` (or use `<button data-save-offline="/files/x.pdf">`); the worker fetches and stores it in `downloads` and replies `{type:"save-for-offline-result", url, ok}`. `{type:"remove-from-offline", url}` deletes it. Only same-origin `/files/*` is accepted. The library is public in v1 (no member gate), so saved copies are fine; revisit if gating returns.

## Elements the layout must include (Remy)
Every page head: `<link rel="manifest" href="/manifest.webmanifest">`, `<link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png">`, `two theme-color metas: `media="(prefers-color-scheme: light)" content="#f7f7f5"` and `dark` `#0f1113``, viewport with `viewport-fit=cover`, and `<script src="/scripts/pwa.js" defer></script>`.

Body (all start `hidden`, script reveals them):
- `#install-button` (button): shown on `beforeinstallprompt`, hidden after tap or `appinstalled`.
- `#ios-install-hint`: shown on iPhone/iPad when not standalone and not dismissed; dismiss with `#ios-install-dismiss` (or any `[data-dismiss]` inside); remembered in `localStorage` key `sj-ios-hint-dismissed`.
- `#update-toast` (`role="status"`) containing `#update-reload`: shown when a new worker is waiting; tap sends `skipWaiting`, page reloads on `controllerchange`.
- Optional `[data-save-offline="/files/..."]` buttons with `[data-save-offline-status]` text sibling.

## How to test
1. DevTools: build, serve over HTTPS or localhost, open Application, Manifest, Installability: no errors. Application, Service Workers: activated, scope `/`. Application, Cache Storage: no `/api/` or `/agents` entries.
2. Offline: load `/` and one article online, reload once, tick Offline in Network (or Playwright `context.setOffline(true)`): visited pages load; an unvisited URL shows "You're offline".
3. Playwright: CDP `Page.getInstallabilityErrors` must be `[]` (poll up to 10 s); pattern in `knowledge/mobile-pwa-expert/examples/pwa.spec.mjs`. Dispatch a synthetic `beforeinstallprompt` to test the button; use an iPhone user agent to test the hint.
4. Real devices (fresh profile, not yet verified): Android Chrome install via button and WebAPK; iPhone Safari Share, Add to Home Screen, icon and name, standalone launch, safe areas, offline.
5. Updates: deploy twice with a changed `VERSION`; toast appears, Refresh activates the new worker, old caches are gone.
6. Netlify (Nico): `/sw.js` served `Cache-Control: no-cache`; `/manifest.webmanifest` with `Content-Type: application/manifest+json` is preferable.
