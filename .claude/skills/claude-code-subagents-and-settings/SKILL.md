---
name: claude-code-subagents-and-settings
description: "Apply the official Claude Code formats for subagents, skills, CLAUDE.md and settings. Use when creating or editing anything under .claude/ or CLAUDE.md."
user-invocable: false
metadata:
  roster-id: S08
  used-by: "meta-agent, api-integration-expert"
---
# Claude Code subagents, skills and settings

Source: https://code.claude.com/docs/en/sub-agents and https://code.claude.com/docs/en/skills (read 2026-11-29; re-check before relying on details).

## Subagents (`.claude/agents/*.md`)
- Frontmatter between `---` lines on line 1. Only `name` and `description` required.
- Fields: `tools`, `disallowedTools`, `model`, `permissionMode`, `maxTurns`, `skills`, `mcpServers`, `hooks`, `memory`, `background`, `effort`, `isolation`, `color`, `initialPrompt`, `omitClaudeMd`. Names are camelCase and must match exactly; unknown fields are silently ignored.
- `skills:` preloads the full skill content at startup.
- `Agent` in `tools` lets an agent spawn subagents (up to 3 layers below the main conversation). `Agent(a, b)` restricts types only when the agent runs as the main thread (`claude --agent <name>`).
- The body replaces Claude Code's system prompt; CLAUDE.md still loads.

## Skills (`.claude/skills/<name>/SKILL.md`)
- Fields lowercase-hyphenated: `name`, `description` (put the use case first; description + `when_to_use` truncated at 1,536 chars), `user-invocable`, `disable-model-invocation`, `allowed-tools`, `context`, `agent`, `paths`, `metadata`, etc.
- `disable-model-invocation: true` also prevents preloading into subagents: don't set it on skills agents need.
- Keep SKILL.md under 500 lines; move detail to supporting files.
- Don't reuse bundled skill names (`code-review`, `simplify`, `security-review`, `init`, `run`, `verify`, `loop`).
