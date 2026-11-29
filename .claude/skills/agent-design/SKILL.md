---
name: agent-design
description: "Design agent roles, boundaries, hand-offs, tools and models for this team. Use when adding, splitting, merging or reconfiguring an agent in .claude/agents."
user-invocable: false
metadata:
  roster-id: S07
  used-by: "meta-agent"
---
# Agent design

## Format (official Claude Code subagents)
- File: `.claude/agents/<name>.md`, YAML frontmatter then the system prompt.
- Required: `name` (lowercase, hyphens, no `:`), `description` (when to delegate).
- Used here: `tools`, `model` (`opus`/`sonnet`/`haiku`/full ID/`inherit`), `skills` (preloaded, full content injected), `color`.
- `personality` is our own field for the Agent Console (Claude Code ignores unknown fields).
- Only the orchestrator lists `Agent` in `tools`; experts can't spawn subagents, so hand-offs go through the orchestrator.

## Principles
- One clear job per agent; ownership of specific files so two agents don't edit the same thing.
- Least privilege: reviewers get read tools; writers get Write/Edit only where they own files.
- Model by cost of error: opus for architecture, security, integration, orchestration; sonnet for builders; haiku for docs upkeep.
- Every system prompt states: role, personality, owns, how to work, hand-off format, rules.
- Keep `docs/expert-roster.md` in sync with the files.
