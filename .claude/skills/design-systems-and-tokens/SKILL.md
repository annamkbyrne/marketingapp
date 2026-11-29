---
name: design-systems-and-tokens
description: "Define color, type, spacing, radius, elevation and material tokens shared by design and code. Use when creating or changing visual styles."
user-invocable: false
metadata:
  roster-id: S32
  used-by: "ui-designer-apple-liquid-glass, ux-designer-apple-hig"
---
# Design systems and tokens

- Tokens live in `src/styles/tokens.css` as custom properties, with light and dark values (`prefers-color-scheme`) and high-contrast overrides (`prefers-contrast: more`).
- Groups: `--color-*` (semantic: `bg`, `surface`, `text`, `text-muted`, `accent`, `danger`, `focus`), `--font-*`, `--space-*` (4 px scale), `--radius-*`, `--shadow-*`, `--material-*` (glass blur, tint, border), `--motion-*` (durations, easings).
- Components use semantic tokens only, never raw hex.
- Every text/background token pair has a documented contrast ratio meeting WCAG AA.
- Changes to tokens are reviewed by the UI designer and accessibility specialist.
