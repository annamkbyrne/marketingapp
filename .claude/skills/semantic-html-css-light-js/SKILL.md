---
name: semantic-html-css-light-js
description: "Build pages with semantic HTML, modern CSS and minimal, progressive JavaScript. Use when writing or reviewing front-end markup, styles or client scripts."
user-invocable: false
metadata:
  roster-id: S25
  used-by: "mobile-pwa-expert, frontend-engineer, performance-engineer"
---
# Semantic HTML, CSS and light client JS

- Landmarks (`header`, `nav`, `main`, `footer`), one `h1`, ordered headings, real `<button>` and `<a>`, labels for every input.
- Links and content work without JS; JS only enhances (install button, progress, notes, search UI, console).
- CSS: tokens as custom properties from `src/styles/tokens.css`; logical properties; `clamp()` for type; container/media queries for layout; respect `prefers-reduced-motion`, `prefers-reduced-transparency`, `prefers-contrast`, `prefers-color-scheme`.
- No inline event handlers or inline scripts (CSP `script-src 'self'`).
- Escape any dynamic text; never `innerHTML` untrusted or model output.
- Touch targets ≥ 44×44 px where possible (24×24 minimum, WCAG 2.5.8).
