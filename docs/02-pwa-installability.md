# 2. PWA installability: iPhone and Android

## Minimum requirements (all platforms)

From MDN, "Making PWAs installable":

1. **A web app manifest**, linked from **every page**: `<link rel="manifest" href="/manifest.webmanifest">`.
2. **Served over HTTPS** (or `localhost` / `127.0.0.1` in development). Netlify serves HTTPS by default, including on Deploy Previews.
3. **A service worker is not required for installability** in current browsers, but we need one for offline reading. (Chrome stopped requiring a service worker with a fetch handler for menu installs in version 108 on mobile.)

### Required manifest members (Chromium: Chrome, Edge, Samsung Internet)

Chrome's install criteria (web.dev) before it fires `beforeinstallprompt` and shows its install promotion:

- `name` or `short_name`
- `icons` including a **192px** and a **512px** icon
- `start_url`
- `display`: one of `fullscreen`, `standalone`, `minimal-ui`, `window-controls-overlay`
- `prefer_related_applications` absent or `false`
- the app is not already installed
- user engagement: at least one click or tap on the page, and at least 30 seconds viewing it, at any time

### Our manifest

```json
{
  "id": "/",
  "name": "The Solo Journal",
  "short_name": "Solo Journal",
  "description": "Resources and tools to help you create a profitable business",
  "start_url": "/?source=pwa",
  "scope": "/",
  "display": "standalone",
  "orientation": "portrait-primary",
  "background_color": "#fffdf9",
  "theme_color": "#fffdf9",
  "icons": [
    { "src": "/icons/icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any" },
    { "src": "/icons/icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any" },
    { "src": "/icons/icon-maskable-512.png", "sizes": "512x512", "type": "image/png", "purpose": "maskable" }
  ]
}
```

- Colours are `#fffdf9`, the editorial page colour (the same value as `--color-bg` in `src/styles/tokens.css`).
- No `shortcuts`: search lives inside `/library/` and there is no Downloads page, so there is nothing valid to point at yet. `screenshots` is not in the shipped manifest until real ones exist. Add them with the manifest when the visuals are final.
- `description` and `screenshots` are shown in the install prompt **on Android only** (MDN). Worth adding: they explain why to install.
- `id` gives the app a stable identity (iOS supports Manifest ID since 16.4, per WebKit).
- The Agent Console is **not** a separate PWA. It lives at `/agents/` inside the same scope but is only reachable after its own login (doc 4).

### iOS extras in `<head>`

```html
<link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#fffdf9">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0f0e13">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
```

Use `env(safe-area-inset-*)` padding in CSS so content clears the notch and home indicator in standalone mode.

## Android

- **Chrome on devices with Google Mobile Services** and **Samsung Internet on Samsung devices** install PWAs as **WebAPKs**: a real launcher entry, app switcher entry, and system settings entry (MDN).
- Firefox, Edge, Opera and others on Android add a browser-badged home screen shortcut instead.
- **Custom install button**: listen for `beforeinstallprompt`, call `preventDefault()`, keep the event, and call `prompt()` from our own "Install the app" button. Show the button only when the event has fired. Chrome throttles the prompt after a user dismisses it, and an installed app never prompts again (test in a fresh profile).
- **Play Store (optional)**: an installable PWA can be packaged for Google Play with PWABuilder (Trusted Web Activity). No code change needed.

## iPhone and iPad

- **Installing**: on iOS 16.4 and later, from the **Share menu → Add to Home Screen** in Safari, Chrome, Edge, Firefox and Orion; on 16.3 and earlier, Safari only (MDN).
- **No `beforeinstallprompt` on iOS** (MDN: "This is not supported on iOS"). So we show our own short instructions to iOS users who are not already in standalone mode: "Tap Share, then Add to Home Screen", with an icon. Detect standalone with `window.matchMedia('(display-mode: standalone)').matches || navigator.standalone`.
- **Web Push and Badging**: supported for Home Screen web apps since **iOS/iPadOS 16.4** (WebKit). Only after the app is added to the Home Screen, and the permission request must come from a user gesture (a button tap). Plan push as an optional later feature (review reminders from `review_after_days`).
- **Storage**: Safari's Intelligent Tracking Prevention can delete a site's script-writable storage after 7 days of Safari use without interaction, but a Home Screen web app has its own counter that matches actual use of the app, and WebKit says first-party data in such apps is not expected to be deleted (WebKit, via OpenPWA summary). Storage can still be evicted under storage pressure or quota. Since Safari 17 / iOS 17, `navigator.storage.persist()` is supported and WebKit grants it based on heuristics such as being opened as a Home Screen web app (WebKit "Updates to Storage Policy").
  - **Design rule**: the device is a cache, not the source of truth. Content can always be re-downloaded. Reading progress and reflection answers are the only device-only data: call `navigator.storage.persist()` after install, and offer "Export my notes" so a client can keep a copy.

## Install prompts: the data-attribute contract

`public/scripts/pwa.js` shows and hides install UI by data attribute, so Home, the footer and the iOS hint can each have their own copy. Every install element starts with the `hidden` attribute, so nothing install-related shows without JavaScript.

| Attribute | Shown when |
|---|---|
| `[data-install-button]` | Android or Chromium, after `beforeinstallprompt`. Tapping it calls `prompt()`. Hidden after use or install. |
| `[data-install-how]` | Any state where the app is not installed. The markup opens the install sheet. |
| `[data-install-how="ios"]` | Only on iPhone and iPad, not installed, not dismissed. Used for "Show me how" in the Home band. |
| `[data-install-fallback]` | Only when no install action is possible (installed, dismissed, offline, or no route). Never next to an install action. Usually "Browse the library". |
| `[data-ios-hint]` | In-flow hint under the header on iPhone and iPad, not installed, not dismissed, and not on `/` (the Home band replaces it there). |
| `[data-install-dismiss]` | Any button, anywhere ("Not now"). Remembers the dismissal and hides the hint. |

- **Dismissal lasts 14 days.** It is stored in `localStorage` (`sj-ios-hint-dismissed`) as a timestamp. After 14 days the hint and the Home band come back.
- **State hook:** `<html data-install-state="available">` or `"none"` is set on load and on every change. A `sj:install-state` event fires on `document` with `detail: { state }`. `available` means an install action exists right now. The Home band uses this to switch its title and text (CSS only).
- The install sheet (`dialog#install-sheet`) is opened by any `[data-open-install-sheet]` button. `src/scripts/install-sheet.js` opens and closes it. `pwa.js` only decides which buttons are visible.

## Offline: the service worker

From MDN "Using Service Workers": register with `navigator.serviceWorker.register('/sw.js')` (scope `/`); `install` populates caches (wrap in `event.waitUntil`); `activate` deletes old caches (`caches.keys()` then `caches.delete()` for anything not in the current version); `fetch` answers requests with `event.respondWith()`. A new worker waits until old pages close unless it calls `skipWaiting()` and `clients.claim()`.

Our caching plan:

| Request | Strategy | Why |
|---|---|---|
| App shell (HTML layout, CSS, JS, icons, `/offline/`) | Precache on `install`, versioned cache name | App opens instantly and offline |
| Pages (every navigation) | **Network-first**: wait up to 3 s for the network, store the answer in `pages-v4`, show it. On failure or timeout show the cached copy, else `/offline/` | A deploy shows on the next visit. The cache is only the offline and bad-signal fallback |
| `/content/index.json`, `/manifest.webmanifest` | Stale-while-revalidate | Fast, and refreshed in the background |
| `/library/` with a query string (`?type=article`) | Served from the cached `/library/` page, query ignored | The filter links work offline (the filters run in the page) |
| Self-hosted web fonts (`.woff2`, `.woff`, `.ttf`, `.otf`) under `/_astro/` and `/fonts/` | Cache-first on first use, capped at 24 files, own `fonts-v4` cache | The editorial type loads once and then works offline. Kept apart so fonts never push out JS or CSS |
| Images | Cache-first with a size cap | Saves data on phones |
| Downloadable files | Network only, **unless** the client taps "Save for offline", then put in a `downloads` cache | Don't fill the phone with files nobody asked for |
| `/api/*` (functions), `/agents/*`, any request with an `Authorization` header, cross-origin requests (Supabase) | **Network only, never cache** | Agent chat, proposals and auth must never be served stale or stored on the device |
| Navigation when offline and not cached | Fallback to `/offline/` | Friendly message instead of the browser error |

Update flow (changed in v4): the new worker calls `skipWaiting()` in `install` and `clients.claim()` in `activate`, so it takes over at once and deletes the old caches. This is safe because pages are network-first (cached HTML never hides a deploy) and hashed `/_astro/*` files are immutable and cache-first, so an open page and its assets cannot mismatch. An open page may still be the old one, so `pwa.js` shows "New version ready. Refresh" when the controller changes. Refresh only reloads; nothing reloads by itself, so nobody is cut off mid-read. Every approved agent change redeploys the site, so this runs often. The earlier plan (stale-while-revalidate pages, skip waiting on tap) left returning visitors on the old design after a deploy.

Visitor still on an old worker (v2/v3) when v4 ships: on the first visit the old worker serves the old cached page. In the background the browser finds the new `/sw.js` (served `no-cache`), v4 installs, skips waiting and activates. The old `pwa.js` on that page reloads on the controller change, so the page switches to the new design within a few seconds. If they leave first, the second visit is served by v4 from the network and is new. From then on every visit is new.

Hand-writing `sw.js` is fine at this size. Workbox (open source) is an option if the caching rules grow.

## When would we need a native wrapper such as Capacitor?

[Capacitor](https://capacitorjs.com/docs/) is a native runtime that runs our web app inside a native iOS/Android shell and gives it access to native SDKs; it also supports shipping the same code as a PWA. We do **not** need it for the first version. Reasons to add it later:

| Need | PWA today | Capacitor |
|---|---|---|
| Listing in the **Apple App Store** | Not possible as a PWA | Yes (Apple may reject apps that are only a wrapped website; the app must feel like an app, see App Store Review Guidelines on minimum functionality) |
| Listing in **Google Play** | Possible via Trusted Web Activity (PWABuilder) | Yes |
| **In-app purchases / store subscriptions** | No | Yes, via store billing plugins (and store fees and rules apply) |
| **Push notifications on iOS** without asking users to add to Home Screen first, or on iOS older than 16.4 | No | Yes (APNs) |
| **Background downloads / background sync on iOS** (e.g. pre-download a whole training) | Limited: Background Sync and Periodic Sync are Chromium-only | Yes |
| Device APIs Safari doesn't expose (HealthKit, contacts, Bluetooth, native share targets on iOS, biometrics as app lock) | Partly or not at all | Yes |
| Large offline libraries that must never be evicted | Best-effort, see storage above | App storage is not subject to browser eviction |

**Recommendation**: ship as a PWA. Revisit Capacitor only if the owner wants App Store presence, store-billed subscriptions, or reliable iOS push for clients who won't add the app to their Home Screen. The static-site architecture (doc 3) is compatible with Capacitor later: its web assets can be the Capacitor `webDir`, with functions called by absolute URL.

## Sources

- MDN, Making PWAs installable: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable
- MDN, Web app manifest: https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Manifest
- MDN, Using Service Workers: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
- web.dev, What does it take to be installable?: https://web.dev/articles/install-criteria
- WebKit, Web Push for Web Apps on iOS and iPadOS: https://webkit.org/blog/13878/web-push-for-web-apps-on-ios-and-ipados/
- WebKit, Updates to Storage Policy: https://webkit.org/blog/14403/updates-to-storage-policy/
- OpenPWA, Safari's 7-day cap on script-writable storage: https://openpwa.net/reference/storage/safari-seven-day-cap/
- Capacitor docs and PWA support: https://capacitorjs.com/docs/ , https://capacitorjs.com/docs/web/progressive-web-apps
- PWABuilder: https://docs.pwabuilder.com/
