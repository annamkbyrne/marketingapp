# MDN: CSS for glass surfaces and user preferences

Sources (read 2026-11-29):
- https://developer.mozilla.org/en-US/docs/Web/CSS/backdrop-filter
- https://developer.mozilla.org/en-US/docs/Web/CSS/@media/prefers-reduced-transparency
- https://playwright.dev/docs/emulation (how we test the preferences)

## backdrop-filter
- "lets you apply graphical effects such as blurring or color shifting to the area behind an element. Because it applies to everything behind the element, to see the effect **the element or its background needs to be transparent or partially transparent**."
- Syntax: `backdrop-filter: blur(4px) saturate(150%);`. Multiple filters are applied in order.
- Ship `-webkit-backdrop-filter` alongside it for older Safari, and wrap glass in `@supports` so browsers without it get a solid surface.

## prefers-reduced-transparency
- "used to detect if a user has enabled a setting on their device to reduce the transparent or translucent layer effects." The values are `no-preference` and `reduce`.
- MDN example: a translucent box becomes more opaque under `@media (prefers-reduced-transparency)`.
- Browser support is incomplete, so also react to `prefers-contrast: more` and `forced-colors: active`. Make the default glass readable on its own.

## Our token pattern
```css
:root { --material-regular-bg: rgb(255 255 255 / .72); --material-blur: 20px; }
.glass { background: var(--material-regular-bg); }
@supports (backdrop-filter: blur(1px)) or (-webkit-backdrop-filter: blur(1px)) {
  .glass { -webkit-backdrop-filter: blur(var(--material-blur)) saturate(160%);
           backdrop-filter: blur(var(--material-blur)) saturate(160%); }
}
@media (prefers-reduced-transparency: reduce), (prefers-contrast: more) {
  .glass { background: var(--color-surface); -webkit-backdrop-filter: none; backdrop-filter: none; }
}
```
Playwright can emulate `contrast: 'more'`, `forcedColors: 'active'` and `reducedMotion: 'reduce'`, so test those. It has no reduced-transparency option, so check that one manually on an iPhone (Settings → Accessibility → Display & Text Size → Reduce Transparency).

## Finding from running the examples (2026-11-29)
axe-core reports text on a `backdrop-filter` surface as **"needs review"** (`bgGradient`), not as a pass or a fail. An axe run with zero violations therefore does **not** prove that glass text is readable. `examples/glass.spec.mjs` blends the glass tint over the extreme colors that can scroll underneath, and requires 4.5:1. Keep that test for every glass component.
