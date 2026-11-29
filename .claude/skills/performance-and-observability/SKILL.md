---
name: performance-and-observability
description: "Keep the app fast on mid-range phones and watch functions and deploys. Use when setting budgets, measuring, or investigating slowness or errors."
user-invocable: false
metadata:
  roster-id: S28
  used-by: "qa-engineer, netlify-engineer, performance-engineer, release-manager"
---
# Performance and observability

- Budgets (mobile, 4G throttled): LCP ≤ 2.5 s, INP ≤ 200 ms, CLS ≤ 0.1; JS ≤ 50 KB gzipped on reader pages; hero images ≤ 150 KB (AVIF/WebP, responsive `srcset`).
- Glass effects (`backdrop-filter`) are GPU-heavy: limit layers, avoid on scrolling lists, provide the reduced-effects fallback.
- Measure before and after with Lighthouse (performance, accessibility, best practices) on a throttled profile; record results per release.
- Functions: watch Netlify function logs for errors, durations near 60 s, 429s; track daily Claude token usage from the `usage` store.
- Deploys: confirm production deploy succeeded and smoke-test key pages after each release.
