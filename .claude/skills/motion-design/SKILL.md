---
name: motion-design
description: "Design purposeful motion and feedback with reduced-motion alternatives. Use when adding transitions, animations or loading states."
user-invocable: false
metadata:
  roster-id: S35
  used-by: "ui-designer-apple-liquid-glass, ux-designer-apple-hig, accessibility-specialist"
---
# Motion design

- Motion explains: where something came from, what changed, that an action worked. No decorative loops.
- Durations: 150-250 ms for small UI, up to 350 ms for sheets; ease-out entering, ease-in leaving; tokens `--motion-*`.
- Use `transform` and `opacity` only (cheap to animate).
- `@media (prefers-reduced-motion: reduce)`: replace movement with fades or instant changes; stop parallax and auto-animations.
- Loading: skeletons for lists, progress text for jobs; streaming chat shows a typing indicator that is not announced repeatedly.
- Nothing flashes more than 3 times per second.
