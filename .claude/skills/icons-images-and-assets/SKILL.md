---
name: icons-images-and-assets
description: "Produce the app icon, maskable icon, splash, UI icons and responsive images within size budgets. Use when adding or changing images or icons."
user-invocable: false
metadata:
  roster-id: S36
  used-by: "ui-designer-apple-liquid-glass, frontend-engineer, performance-engineer"
---
# Icons, imagery and asset pipeline

- App icons: 192 and 512 PNG, maskable 512 with the mark inside the 80% safe zone, `apple-touch-icon` 180; original artwork.
- UI icons: inline SVG with `currentColor`; decorative `aria-hidden="true"`; icon-only buttons need an accessible label.
- Content images: AVIF/WebP with fallback, `srcset`/`sizes`, explicit `width`/`height` (no layout shift), `loading="lazy"` below the fold; hero ≤ 150 KB.
- Screenshots for the manifest: narrow 1080×1920 with labels.
- Every content image has `hero_alt` or `alt`; decorative images `alt=""`.
