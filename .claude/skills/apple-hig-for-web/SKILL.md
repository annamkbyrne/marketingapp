---
name: apple-hig-for-web
description: "Apply the principles of Apple's Human Interface Guidelines to a web app. Use when designing navigation, layout, controls or interactions."
user-invocable: false
metadata:
  roster-id: S31
  used-by: "ui-designer-apple-liquid-glass, ux-designer-apple-hig, accessibility-specialist"
---
# Apple Human Interface Guidelines, adapted to the web

- Principles: **clarity** (legible text, clear purpose), **deference** (UI supports content, content first), **depth** (layers and motion convey hierarchy).
- Navigation: a bottom tab bar for 3-5 top destinations (Home, Library, Downloads, Search); hierarchical push within a section with a clear Back; sheets for focused tasks (filters, install hint, approve confirm).
- Controls: large touch targets (aim 44×44 pt), standard-looking buttons, clear destructive styling for Reject/Delete.
- Typography: system font stack (`-apple-system, BlinkMacSystemFont, "SF Pro", system-ui, …`), Dynamic-Type-like scaling via `rem` and `clamp()`.
- Respect platform settings: dark mode, reduced motion, reduced transparency, increased contrast.
- Feedback for every action (pressed state, progress, confirmation). Use Apple's ideas, not Apple's assets or trademarks.
