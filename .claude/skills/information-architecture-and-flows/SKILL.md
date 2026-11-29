---
name: information-architecture-and-flows
description: "Design the sitemap, navigation and task flows including empty, error and offline states. Use when planning screens or changing how users move through the app."
user-invocable: false
metadata:
  roster-id: S37
  used-by: "ux-designer-apple-hig, accessibility-specialist, content-strategist"
---
# Information architecture and user flows

- Top level (tab bar): Home, Library, Downloads, Search; Account/Help in a consistent place. Console at `/console/` for the owner only.
- Core flows: first visit → login → install hint → Home; continue training; find via search/filter; save a download offline; reflection prompt; next step.
- Console flows: login → pick agent → chat → proposal card → review diff → Approve (confirm) → committed/deploying; long job → progress → done/paused → Continue.
- Every screen defines: empty state (what to do first), loading, error (what happened + what to do), offline (what still works).
- Keep flows short: fewest taps to the client's goal; no dead ends; Back always works.
- Validate with simple prototypes or walkthroughs before visual polish.
