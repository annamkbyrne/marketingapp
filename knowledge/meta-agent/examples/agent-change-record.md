# Example: an evaluated change to an agent (what good looks like)

**Agent:** `content-editor` · **Date:** 2026-12-06 · **Changed by:** meta-agent

## Problem
In 3 of the last 10 console sessions the owner flagged, content-editor proposed articles with **two** `next_step`-style calls to action in the body. The content model allows exactly one.

## Change (one thing at a time)
Added one line to the **Rules** section of `.claude/agents/content-editor.md`, with the reason:
> End with exactly one next step, the `next_step` field. Don't add extra calls to action in the body, because a single clear action converts better and the content model allows only one.

Nothing else changed: same model (`sonnet`), same skills, same tools.

## Evaluation (`evals/agents/content-editor.md`, 8 tasks × 4 criteria)
| Criterion | Before | After |
|---|---|---|
| All required fields filled | 8/8 | 8/8 |
| Exactly one next step | 5/8 | 8/8 |
| Outcome stated first | 7/8 | 7/8 |
| No invented facts (`TODO(owner)` used) | 8/8 | 8/8 |
| **Total** | **28/32** | **31/32** |
Cost per task didn't change meaningfully, in either output tokens or turns.

## Decision
Keep the change. Logged in the `docs/expert-roster.md` changelog. The remaining "outcome first" miss is tracked as the next experiment. Don't fix it in the same change.

## Validation
`node --experimental-strip-types --test knowledge/meta-agent/examples/validate-team.test.mts` → pass.
