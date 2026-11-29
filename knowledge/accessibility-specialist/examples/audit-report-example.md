# Example: accessibility audit report (what good looks like)

**Scope:** Agent Console: chat and proposal review screens, Deploy Preview #42
**Date:** 2026-11-29 · **Reviewer:** accessibility-specialist · **Standard:** WCAG 2.2 AA

**Method:**
- axe-core via Playwright (tags `wcag2a`, `wcag2aa`, `wcag21aa`, `wcag22aa`) on both screens, in light and dark mode
- keyboard-only pass
- VoiceOver on iOS 18 Safari
- TalkBack on Android 15 Chrome
- 200% text and 320 px reflow

## Summary
| Severity | Count |
|---|---|
| Blocking | 1 |
| Should fix | 2 |
| Note | 1 |
Verdict: **approve with changes.** Fix the blocking item before release.

## Findings
### 1. Blocking: the Approve button is hidden under the floating bar when it gets focus
- **WCAG:** 2.4.11 Focus Not Obscured (Minimum)
- **Where:** `src/pages/console/proposal.astro`, bottom action bar
- **Who is affected:** keyboard and switch users tabbing to Approve on a phone. The focused button sits entirely under the fixed bar.
- **Fix:** add `scroll-padding-bottom: 96px` to `html`, or make the action bar part of the document flow on screens under 480 px. Retest with Tab from the last diff line.

### 2. Should fix: the diff shows added and removed lines by color alone
- **WCAG:** 1.4.1 Use of Color
- **Where:** `DiffView` component
- **Who is affected:** color-blind users, and anyone in forced-colors mode
- **Fix:** prefix each line with `+` or `−`, and add visually hidden text "added line" or "removed line". Keep the color.

### 3. Should fix: the streaming status is announced twice on iOS
- **WCAG:** 4.1.3 Status Messages
- **Where:** the `#status` element has both `role="alert"` and `aria-live="assertive"`
- **Who is affected:** VoiceOver users hear each status twice. MDN notes that combining these "causes double speaking issues in VoiceOver on iOS".
- **Fix:** use `role="status" aria-live="polite"`, and keep `role="alert"` only for errors.

### 4. Note: axe can't check text contrast on the glass tab bar
- axe lists it under "needs review" because of `backdrop-filter`. The UI designer's worst-case contrast test covers it (`knowledge/ui-designer-apple-liquid-glass/examples/glass.spec.mjs`). Keep that test in CI.

## What's good (keep it)
- The live regions are in the initial markup, and streamed text isn't announced token by token.
- The login allows paste and password managers (3.3.8).
- All targets are 44 × 44 px or larger.

## Retest
Retest findings 1 to 3 on the next Deploy Preview. Sign off once 1 is fixed and 2 and 3 are fixed or ticketed.
