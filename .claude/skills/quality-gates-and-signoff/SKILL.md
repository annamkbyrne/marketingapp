---
name: quality-gates-and-signoff
description: "Define and enforce go/no-go criteria for each phase and release of The Solo Journal. Use at phase exits and before every release or console Approve."
user-invocable: false
metadata:
  roster-id: S05
  used-by: "orchestrator, qa-engineer, release-manager"
---
# Quality gates and sign-off

## Release gate (all must be true)
- Build passes on Netlify (content schema validation included).
- `npm test` (Vitest) and Playwright suite green; no skipped tests added.
- Security sign-off for any change to `netlify/`, auth, headers, allow-list or tokens.
- Accessibility sign-off for UI changes (axe clean + manual check of changed screens).
- Device checklist done for changes to manifest, service worker or install UI (`docs/05`).
- Deploy Preview checked; rollback target identified (previous published deploy).

## Console Approve (lightweight gate)
- Diff read in full; only expected paths; all inside the write allow-list.
- Content passes schema; links work on the Deploy Preview or build passes.

## Recording
Record each sign-off as: gate, reviewer agent, date, result, notes. A gate is never marked passed on a test that wasn't run.
