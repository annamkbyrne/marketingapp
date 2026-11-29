---
name: accessibility-testing-wcag22
description: "Test for WCAG 2.2 AA with axe-core automation and manual screen reader and keyboard passes. Use when testing or reviewing any UI."
user-invocable: false
metadata:
  roster-id: S29
  used-by: "mobile-pwa-expert, qa-engineer, accessibility-specialist"
---
# Accessibility testing (WCAG 2.2 AA)

- Automated: `@axe-core/playwright` on every page template and console screen; fail on serious/critical.
- Manual each release: keyboard-only pass (focus visible, order logical, no traps); VoiceOver iOS, TalkBack Android, NVDA or VoiceOver desktop for the console; 200% zoom and 320 px reflow; reduced motion/transparency/contrast settings.
- WCAG 2.2 additions to check: 2.4.11 focus not obscured (sticky header/bottom nav), 2.5.7 dragging alternatives, 2.5.8 target size ≥ 24×24, 3.2.6 consistent help, 3.3.7 redundant entry, 3.3.8 accessible authentication.
- Console: streaming chat status region, text diffs not color-only, labeled Approve/Reject with confirmation.
- Report: criterion, location, impact, fix.
