# Incident record: broken Library page after an Approve (example)

**Detected:** 2026-12-05 09:41 UTC, by the owner ("Library shows a blank page")
**Cause:** an approved content edit set `related: [offer-ladder-lesson-9]`, a slug that doesn't exist. The template threw at runtime on the client-side "related" widget. The schema validated the slug's format, but not whether it exists.

## Timeline (UTC)
| Time | Action |
|---|---|
| 09:41 | Reported |
| 09:43 | **Rolled back**: Netlify → Deploys → previous deploy `675a11…` → **Publish deploy**. Instant |
| 09:44 | **Locked** auto publishing, so the next Approve can't re-publish the broken state |
| 09:45 | Confirmed the Library works on production |
| 10:20 | Fix merged via a pull request: the build now fails when `related` or `used_in` points to a missing slug. The Deploy Preview was checked |
| 10:24 | Fixed deploy published. **Unlocked** auto publishing |

## Follow-ups
- [x] Add a cross-reference check to the content build (owner: frontend-engineer).
- [x] Add a test: a proposal with an unknown `related` slug fails the build (owner: qa-engineer).
- [ ] The Console should show the build status after Approve, so the owner sees failures before clients do (owner: agent-console-engineer).

## What went well
Rollback took 2 minutes, and locking prevented a repeat.
