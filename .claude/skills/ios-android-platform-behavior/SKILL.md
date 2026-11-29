---
name: ios-android-platform-behavior
description: "Account for iOS Safari/WebKit and Android browser differences, and know when a native wrapper is needed. Use when a feature depends on platform capabilities."
user-invocable: false
metadata:
  roster-id: S24
  used-by: "mobile-pwa-expert, ux-designer-apple-hig"
---
# iOS and Android platform behavior

- iOS Home Screen web apps: Web Push and Badging since 16.4 (only after Add to Home Screen; permission from a user tap). Manifest `id` supported.
- iOS storage: ITP's 7-day cap applies to Safari tabs; Home Screen apps have their own counter. Eviction still possible under pressure; `navigator.storage.persist()` supported since iOS 17. Offer "Export my notes".
- Safe areas: `viewport-fit=cover` + `env(safe-area-inset-*)`.
- Android: WebAPK on Chrome+GMS and Samsung Internet; others add a browser shortcut. Background Sync / Periodic Sync are Chromium-only.
- Capacitor only if the owner needs App Store listing, store-billed subscriptions, iOS push without Home Screen install, background downloads or native APIs (`docs/02`). Keep the static build compatible.
- Test on real devices; simulators miss install and storage behavior.
