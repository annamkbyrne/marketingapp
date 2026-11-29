# The Solo Journal

A mobile-first, installable web app (PWA) on Netlify. A solo business owner's clients use it to read blogs and articles, work through trainings and download resources. An owner-only **Agent Console** lets the owner chat with the agents in `.claude/agents/` and approve the changes they propose. An approved change is committed to GitHub, and the commit triggers a Netlify redeploy.

## Fixed decision

**Static front end, Netlify Functions for the Claude and GitHub calls, no other servers.** No databases beyond Netlify Blobs, and no paid content APIs. Any proposal that breaks this goes to the orchestrator and then to the owner.

## Read first

- `docs/README.md`: index of the design docs (use case and content model, PWA, architecture, Agent Console and security, testing and accessibility).
- `docs/expert-roster.md`: the team, their jobs and the skills they share.

## The team

Every agent also has its own knowledge folder, `knowledge/<agent-name>/`. It holds two subfolders:
- `docs/`: reference notes taken from the official documentation, each with its source link.
- `examples/`: small worked examples of what good looks like. The code examples are runnable tests.

Each agent's "Before you answer" section tells it to read its whole folder first and to prefer it over memory. Run all the examples with `cd knowledge && npm install && npm test`. The index is `knowledge/README.md`.

Eighteen project subagents live in `.claude/agents/`, and 42 project skills live in `.claude/skills/<skill-name>/SKILL.md`. Each agent has a first name, a personality and a model chosen for its job (see `docs/agent-brains.md`). Each agent lists its skills in its `skills:` field. Claude Code loads those skills into the agent when it starts, so the skills are the shared standards the agents follow. The skills are set `user-invocable: false`, so they stay out of the `/` menu.

| Agent | Role |
|---|---|
| `orchestrator` (Atlas, opus) | Runs the team: plans, dispatches, routes hand-offs, enforces gates, reports to the owner |
| `meta-agent` (Ada, sonnet) | Builds and improves the agents and skills |
| `software-architect` (Arlo, opus) | System design, ADRs, interfaces |
| `api-integration-expert` (Kai, sonnet) | Claude API, Claude Code, GitHub REST API, libraries |
| `mobile-pwa-expert` (Pip, sonnet) | Manifest, service worker, offline, iOS and Android |
| `security-expert` (Rook, opus) | Threat model, secrets, auth, allow-list, security sign-off |
| `agent-console-engineer` (Quinn, opus) | The Agent Console: chat, jobs, proposals, approve → commit |
| `ui-designer-apple-liquid-glass` (Sable, sonnet) | Apple-inspired Liquid Glass visual design and tokens |
| `ux-designer-apple-hig` (Wren, sonnet) | Flows and interaction following Apple's Human Interface Guidelines |
| `qa-engineer` (Tess, sonnet) | Tests and the release test report |
| `netlify-engineer` (Nico, sonnet) | `netlify.toml`, Functions config, Blobs, env vars, deploys |
| `frontend-engineer` (Remy, sonnet) | Astro pages, components, Pagefind, client JS |
| `accessibility-specialist` (Iris, sonnet) | WCAG 2.2 AA by design, audits, sign-off |
| `content-strategist` (Margo, sonnet) | Content model, voice, growth metrics |
| `content-editor` (Hazel, sonnet) | Writes the library in the owner's voice |
| `performance-engineer` (Dash, sonnet) | Budgets and speed on real phones |
| `technical-writer` (Penn, haiku) | Docs, owner guides, changelog |
| `release-manager` (Otto, haiku) | Release checklist, sign-offs, rollback |

## How the team works

### The orchestrator runs the experts in parallel

For any multi-step goal, start with the orchestrator: ask Claude to "use the orchestrator", or run the session as it with `claude --agent orchestrator`. The orchestrator plans the work, then sends **every task whose inputs are ready at the same time**, as several Agent calls in one message. Independent experts never wait on each other. For example, the architecture review, Wren's flows and the threat model all start together. Later tasks start as soon as the work they depend on comes back.

### Agents hand work to each other through the orchestrator

Only the orchestrator has the `Agent` tool, so experts can't start other agents. When an expert needs something from a colleague, it ends its report with a hand-off block like this:

```
Status: done | partial | blocked
Changed: <files>
Verified: <what was run or checked>
Open items: <what's left>
Needs: <agent-name>: <what is needed>
```

The orchestrator reads each `Needs:` line, sends the named expert the task with the context it needs, and passes the result back. Reviews work the same way:
- `security-expert` reviews anything touching functions, auth, the allow-list, headers or tokens.
- `accessibility-specialist` reviews UI changes.
- `qa-engineer` reviews tests.
- `release-manager` reviews releases.

Experts stay inside the files they own. If a change belongs to someone else's files, they describe it under `Needs:` and the orchestrator routes it.

### Gates

Work moves through design, build, test and deploy. The orchestrator moves a phase on only after that phase's gate passes. The gates are listed in `docs/expert-roster.md` and in the `quality-gates-and-signoff` skill.

## Rules for every session and agent

- Never put a secret in client code, a commit, a log or a message. Secrets live only in Netlify environment variables scoped to Functions.
- The Agent Console only **proposes** changes. Nothing is committed without the owner's Approve click, and agents can only change paths in the write allow-list in `netlify/functions/_lib/allowlist.ts`.
- Changes to `.claude/`, `netlify/`, `.github/`, `netlify.toml`, `package.json` or build config go through a normal reviewed commit in Claude Code, never through the console.
- Tests never call the real Claude API or push to GitHub.
- Check the current official docs (Netlify, MDN, Claude, GitHub, Claude Code) before relying on a limit, price or API shape.
- Report faithfully: say what was verified and what wasn't.

## Changing the team

Ask the `meta-agent`. It keeps `.claude/agents/`, `.claude/skills/` and `docs/expert-roster.md` in sync. It follows the official formats (https://code.claude.com/docs/en/sub-agents, https://code.claude.com/docs/en/skills) and evaluates each change before keeping it.
