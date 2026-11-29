---
name: liquid-glass-on-the-web
description: "Build an Apple-inspired Liquid Glass look with CSS: translucent layered materials with readable text and solid fallbacks. Use when designing or implementing glass surfaces."
user-invocable: false
metadata:
  roster-id: S33
  used-by: "ui-designer-apple-liquid-glass, frontend-engineer"
---
# Liquid Glass on the web

- Material: `background: color-mix(in srgb, var(--surface) 60%, transparent)`; `backdrop-filter: blur(20px) saturate(160%)` (with `-webkit-` prefix for Safari); a 1 px light inner border; soft shadow; subtle specular gradient overlay.
- Use glass for **chrome** (tab bar, nav bar, sheets, toasts), not for long reading text. Reading surfaces stay solid for legibility.
- Contrast: test text on the worst-case content behind the glass; add a tint layer until AA holds in light and dark.
- Fallbacks: `@supports not (backdrop-filter: blur(1px))`, `@media (prefers-reduced-transparency: reduce)`, `@media (prefers-contrast: more)` → solid surface tokens.
- Performance: few stacked glass layers; avoid on large scrolling regions; check frame rate on a mid-range Android phone.
- Original work inspired by Apple's design language; don't copy Apple icons, images or trademarks.
