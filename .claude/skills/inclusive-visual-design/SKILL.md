---
name: inclusive-visual-design
description: "Design visuals that work for everyone: contrast, color independence, transparency and contrast preferences, dark mode. Use when choosing colors, materials or visual states."
user-invocable: false
metadata:
  roster-id: S34
  used-by: "ui-designer-apple-liquid-glass, accessibility-specialist"
---
# Inclusive visual design

- Contrast: text 4.5:1 (large 3:1); UI components and focus indicators 3:1 against adjacent colors, including over glass.
- Never color alone: pair color with text, icons or patterns (diff added/removed, errors, states).
- Honor `prefers-reduced-transparency`, `prefers-contrast: more`, `prefers-color-scheme`, `forced-colors: active` (use system colors, keep borders visible).
- Focus ring: 2-3 px, high contrast, offset, never removed.
- Text over images: overlay or solid backing; `hero_alt` required.
- Check with a contrast tool and with grayscale/color-blindness simulation.
