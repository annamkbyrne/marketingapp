---
name: pwa-installability
description: "Make The Solo Journal installable on Android and iPhone: manifest, icons, install prompts. Use when touching the manifest, icons, head tags or install UI."
user-invocable: false
metadata:
  roster-id: S22
  used-by: "mobile-pwa-expert, qa-engineer"
---
# PWA installability

Sources: MDN Making PWAs installable; web.dev install criteria (read 2026-11-29).

- Manifest linked from **every** page; served over HTTPS.
- Chromium requires: `name`/`short_name`, icons **192** and **512**, `start_url`, `display` (`standalone`), `prefer_related_applications` absent/false; plus engagement (a tap and 30 s on page). Add a maskable icon, `id`, `scope`, `description`, `screenshots` (shown on Android install UI).
- Android: custom Install button via `beforeinstallprompt` (`preventDefault`, keep event, `prompt()` on tap). Chrome+GMS and Samsung Internet install as WebAPK.
- iOS: no `beforeinstallprompt`. Show "Tap Share, then Add to Home Screen" when not standalone (`matchMedia('(display-mode: standalone)')` or `navigator.standalone`). iOS 16.4+ installs from Safari, Chrome, Edge, Firefox, Orion. Add `apple-touch-icon` 180px.
- Verify in Chrome DevTools → Application → Manifest → Installability (Lighthouse 12 has no PWA category). Test install in a fresh profile.
