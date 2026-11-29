# Core Web Vitals

Source: https://web.dev/articles/vitals (read 2026-11-29)

| Metric | Measures | "Good" |
|---|---|---|
| **LCP** Largest Contentful Paint | loading | within **2.5 s** of when the page starts loading |
| **INP** Interaction to Next Paint | interactivity | **200 ms** or less |
| **CLS** Cumulative Layout Shift | visual stability | **0.1** or less |

- "A good threshold to measure is the **75th percentile** of page loads, segmented across mobile and desktop devices." A page passes if it meets all three at p75.
- "The easiest way to measure all the Core Web Vitals is to use the **web-vitals** JavaScript library."
- Lab tools (Lighthouse) approximate these numbers. Field data (real users) is what counts.

## Our budgets (mobile, throttled, p75)
| Budget | Target |
|---|---|
| LCP | ≤ 2.5 s (aim 2.0 s) |
| INP | ≤ 200 ms |
| CLS | ≤ 0.1 (aim 0.05) |
| JS on reading pages | ≤ 50 KB gzipped |
| Hero image | ≤ 150 KB |
| Glass layers on screen | ≤ 2 |

## Privacy note
Field measurement with `web-vitals` would send data somewhere. Our first version collects no client analytics (`docs/01`), so measure in the lab per release. Add field data only if the owner approves a privacy-friendly endpoint.
