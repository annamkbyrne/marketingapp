# PWA spec (Pip)

Files: `public/manifest.webmanifest`, `public/sw.js`, `public/offline/index.html`, `public/scripts/pwa.js`, `public/icons/*`.
Astro copies `public/` to the `dist/` root unchanged.

## Manifest
`id "/"`, `start_url "/?source=pwa"`, `scope "/"`, `display standalone`, `orientation portrait-primary`, name "The Solo Journal", short name "Solo Journal".
Colours: `background_color` and `theme_color` are `#fffdf9`, the editorial page colour (`--color-bg` in `src/styles/tokens.css`). The pages' two theme-color metas handle light and dark: light `#fffdf9`, dark `#0f0e13` (set in `src/layouts/Base.astro`).
No `shortcuts` (no /downloads/ or /search/ pages; search is inside /library/).
Icons: `icon-192.png`, `icon-512.png`, `icon-maskable-512.png` (mark at scale 1.0, inside the safe circle), plus `apple-touch-icon-180.png` linked from pages. The editorial redesign does not change the icon (visual-spec §4).
Screenshots are not set yet (Android's richer install UI wants them): add real ones once the visuals are final.

## Cache table (`sw.js`, VERSION `v4`)
| Request | Strategy | Cache |
|---|---|---|
| Install precache: `/`, `/library/`, `/resources/`, `/offline/`, `/manifest.webmanifest`, 3 icons | precache | `shell-v4` |
| Navigations (pages, `/library/<slug>/`) | **network-first**, 3 s timeout. Network answer is stored and shown. On failure or timeout: cached copy (matched by origin+path, query ignored), else `/offline/`. With nothing cached, a slow request keeps waiting for the network rather than showing `/offline/` | `pages-v4` (max 60) |
| `/library/?type=...` (filter links) | Answered from the cached `/library/` page (`ignoreSearch`), so the filters work offline | `pages-v4` |
| `/content/index.json`, `/manifest.webmanifest` | stale-while-revalidate | `pages-v4` |
| `/_astro/*` hashed JS and CSS | cache-first | `assets-v4` (max 80) |
| Web font files (`.woff2`, `.woff`, `.ttf`, `.otf`) under `/_astro/` and `/fonts/` | cache-first on first use (not precached: hashed names are unknown to `sw.js`) | `fonts-v4` (max 24) |
| `/scripts/*`, `/icons/*`, other `/fonts/*` (unhashed) | stale-while-revalidate | `assets-v4` |
| `/pagefind/*` (search index, wasm, chunks) | stale-while-revalidate | `pagefind-v4` (max 150) |
| `/files/*` | network-only; served from `downloads` only if saved | `downloads` (not versioned) |
| `/api/*`, `/agents*`, `/console/*`, `/login*` | not intercepted, never cached | none |
| Any request with an `Authorization` header | not intercepted, never cached | none |
| Any cross-origin request (Supabase auth, etc.) | not intercepted | none |
| Non-GET | not intercepted | none |

Lifecycle: `install` calls `skipWaiting()`; `activate` deletes every cache not in `{shell-v4, pages-v4, assets-v4, pagefind-v4, fonts-v4, downloads}` and claims clients. The `{type:"skipWaiting"}` page message is still honoured but no longer needed.
Bump `VERSION` when the precache list or a caching rule changes. History: v2 added `/library/`, `/resources/` and the pagefind cache. v3 came with the editorial redesign and added the `fonts-v3` cache. v4: network-first navigations, immediate takeover (the SWR pages left visitors on the old design after a deploy).
The cache name `downloads` is fixed: `src/scripts/library.js` reads it for the saved badges. Only `basic`, non-redirected, 200 responses are stored.

Save for offline: page posts `{type:"save-for-offline", url:"/files/x.pdf"}` (or use `<button data-save-offline="/files/x.pdf">`); the worker fetches and stores it in `downloads` and replies `{type:"save-for-offline-result", url, ok}`. `{type:"remove-from-offline", url}` deletes it. Only same-origin `/files/*` is accepted. The library is public in v1 (no member gate), so saved copies are fine; revisit if gating returns.

## Install UI contract (`public/scripts/pwa.js`)
The full table of data attributes is in [doc 02](../02-pwa-installability.md#install-prompts-the-data-attribute-contract). Summary:
- `[data-install-button]`, `[data-install-how]`, `[data-install-how="ios"]`, `[data-install-fallback]`, `[data-ios-hint]`, `[data-install-dismiss]`: all start `hidden`; the script shows them.
- Dismissal ("Not now", or `[data-dismiss]` inside the hint) lasts **14 days**, stored in `localStorage` key `sj-ios-hint-dismissed`.
- `<html data-install-state="available|none">` and a `sj:install-state` event on `document` report whether an install action exists. The Home band switches on this.
- The old ids `#install-button`, `#ios-install-hint` and `#ios-install-dismiss` still work as aliases in `pwa.js`.

## Elements the layout must include (Remy)
Every page head (`src/layouts/Base.astro`): `<link rel="manifest" href="/manifest.webmanifest">`, `<link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png">`, two theme-color metas (`media="(prefers-color-scheme: light)" content="#fffdf9"` and `media="(prefers-color-scheme: dark)" content="#0f0e13"`), viewport with `viewport-fit=cover`, and `<script src="/scripts/pwa.js" defer></script>`.

Body:
- The install elements listed above, each starting `hidden`.
- `#update-toast` (`role="status"`) containing `#update-reload`: shown on `controllerchange` (a new worker took over; the first install is ignored). Refresh reloads the page. No automatic reload.
- Optional `[data-save-offline="/files/..."]` buttons with `[data-save-offline-status]` text sibling.

## How to test
1. DevTools: build, serve over HTTPS or localhost, open Application, Manifest, Installability: no errors. Application, Service Workers: activated, scope `/`. Application, Cache Storage: no `/api/` or `/agents` entries. After one visit, `fonts-v4` holds the `.woff2` files and holds no more than 24.
2. Offline: load `/` and one article online, reload once, tick Offline in Network (or Playwright `context.setOffline(true)`): visited pages load; a `/library/?type=article` link works from the cached `/library/` page; an unvisited URL shows "You're offline".
3. Playwright: CDP `Page.getInstallabilityErrors` must be `[]` (poll up to 10 s); pattern in `knowledge/mobile-pwa-expert/examples/pwa.spec.mjs`. Dispatch a synthetic `beforeinstallprompt` to test the button; use an iPhone user agent to test the hint. Dismiss the hint and check it stays hidden for 14 days.
4. Real devices (fresh profile, not yet verified): Android Chrome install via button and WebAPK; iPhone Safari Share, Add to Home Screen, icon and name, standalone launch, safe areas, offline.
5. Updates: deploy twice with a changed `VERSION`; the new worker activates by itself, toast appears on the open page, the next navigation shows the new deploy, old caches are gone. Automated: "pages are network-first" in `tests/e2e/pwa.spec.ts`.
6. Netlify (Nico): `/sw.js` served `Cache-Control: no-cache`; `/manifest.webmanifest` with `Content-Type: application/manifest+json` is preferable.
