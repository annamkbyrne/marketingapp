---
name: design-review-and-critique
description: "Review work against goals, the docs and guidelines, and give specific, actionable feedback. Use when reviewing a design, plan, diff or another agent's output."
user-invocable: false
metadata:
  roster-id: S04
  used-by: "orchestrator, ui-designer-apple-liquid-glass, ux-designer-apple-hig"
---
# Design review and critique

1. Restate what the work is meant to achieve and which docs govern it.
2. Check it against: the fixed architecture constraint, the relevant doc section, accessibility (WCAG 2.2 AA), security rules, and the owner's stated goal.
3. Report findings in priority order: **blocking** (must fix), **should fix**, **nit**.
4. Each finding: where (file:line or screen/component), what's wrong, why it matters, the concrete fix.
5. Say what is good and should stay, so it isn't changed by accident.
6. End with a verdict: approve / approve with changes / needs another round.

Don't redesign in a review; propose the smallest change that fixes each issue.
