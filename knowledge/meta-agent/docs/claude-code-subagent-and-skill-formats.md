# Claude Code: subagent and skill file formats

Sources (read 2026-11-29):
- https://code.claude.com/docs/en/sub-agents
- https://code.claude.com/docs/en/skills

## Subagents (`.claude/agents/*.md`)
- YAML frontmatter between `---` lines, **starting on the file's first line**, then the system prompt in Markdown. "Only `name` and `description` are required."
- "Multi-word field names use camelCase … and must match the table exactly: **Claude Code ignores a field it doesn't recognize without reporting an error.**" To find a misspelled field, run `claude --debug` and search for `does not recognize or apply`.
- Fields:
  - `name`: up to 256 chars, no `:`. The filename doesn't have to match.
  - `description`: when to delegate.
  - `tools`: a comma string or a list. Omit it to inherit everything.
  - `disallowedTools`.
  - `model`: `sonnet`, `opus`, `haiku`, `fable`, a full ID, or `inherit`.
  - `permissionMode`, `maxTurns`, `autoCompactWindow`.
  - `skills`: "preload into the subagent's context at startup. The full skill content is injected."
  - `mcpServers`, `hooks`, `memory` (`user`, `project` or `local`), `background`, `omitClaudeMd`, `effort`, `isolation: worktree`, `color` (red, blue, green, yellow, purple, orange, pink or cyan), `initialPrompt`, `experimental.cacheTtl`.
- "To preload Skills into context, use the `skills` field rather than listing `Skill` here."
- Claude Code watches `.claude/agents/` and picks up changes "within a few seconds".
- Validate with `claude plugin validate .claude/agents`.

## Skills (`.claude/skills/<name>/SKILL.md`)
- "Field names use lowercase words separated by hyphens, except `when_to_use`." All fields are optional, and `description` is recommended.
- `description` + `when_to_use` are "truncated at 1,536 characters in the skill listing … Put the key use case first."
- `disable-model-invocation: true` "also prevents the skill from being preloaded into subagents." **Never set it on a skill an agent lists.**
- `user-invocable: false` hides the skill from the `/` menu. Use it for background knowledge.
- Other fields: `allowed-tools`, `disallowed-tools`, `model`, `effort`, `context: fork`, `agent`, `paths`, `metadata` (a free-form map), `license`, `compatibility`, `arguments`, `argument-hint`, `hooks`, `shell`.
- "Keep `SKILL.md` under 500 lines. Move detailed reference material to separate files."
- Name clashes: your skill replaces a bundled one with the same name (for example `code-review`), but not its aliases. Avoid bundled names.
- Validate with `claude plugin validate .claude/skills`.
