# Agent knowledge

Each agent in `.claude/agents/` has its own folder here. Its "Before you answer" section tells it to read the whole folder first and to prefer it over memory.

```
knowledge/<agent-name>/
  docs/       reference notes taken from the official documentation, each with source links and the date read
  examples/   small worked examples of what good looks like; the code ones are runnable tests
```

## Run the examples
```bash
cd knowledge
npm install
npm test            # unit examples (node --test) + browser examples (Playwright, Chromium)
```
- The unit examples run TypeScript directly with `node --experimental-strip-types`.
- The browser examples use `@playwright/test@1.63.0` and a tiny static server (`tools/serve.mjs`).
- Nothing calls the real Claude API or GitHub: the examples use the official SDK with a fake `fetch`.
- `meta-agent/examples/validate-team.test.mts` checks the real `.claude/agents`, `.claude/skills` and this folder against the official formats and our rules.

## Contents
| Agent | Notes | Examples | Official sources |
|---|---|---|---|
| `accessibility-specialist` | 2 | `accessible-chat.html`, `accessible-chat.spec.mjs`, `audit-report-example.md` | developer.mozilla.org, playwright.dev, www.w3.org |
| `agent-console-engineer` | 2 | `approve-commit.mts`, `approve-commit.test.mts`, `sse.mts`, `sse.test.mts`, `tool-loop.mts`, `tool-loop.test.mts` | docs.github.com, platform.claude.com |
| `api-integration-expert` | 4 | `claude-client.mts`, `claude-client.test.mts`, `github-read.mts`, `github-read.test.mts` | code.claude.com, developer.mozilla.org, docs.github.com, docs.netlify.com, pagefind.app, platform.claude.com |
| `content-editor` | 1 | `article-price-your-first-offer.content.md`, `before-after-edit.md`, `training-lesson-1.content.md` | developers.google.com, digital.gov, www.nngroup.com |
| `content-strategist` | 1 | `content-brief.md`, `resource-pricing-worksheet.content.md` | developers.google.com |
| `frontend-engineer` | 3 | `article.html`, `article.spec.mjs`, `content-schema.mts`, `content-schema.test.mts` | developer.mozilla.org, docs.astro.build, pagefind.app, playwright.dev |
| `meta-agent` | 2 | `agent-change-record.md`, `validate-team.mts`, `validate-team.test.mts` | code.claude.com, platform.claude.com |
| `mobile-pwa-expert` | 2 | `pwa-demo`, `pwa.spec.mjs` | developer.mozilla.org, web.dev, webkit.org |
| `netlify-engineer` | 2 | `auth-login.mts`, `auth-login.test.mts`, `member-gate.test.mts`, `member-gate.ts`, `netlify-toml.test.mts`, `netlify.toml` | docs.netlify.com |
| `orchestrator` | 1 | `handoff-routing.md`, `parallel-waves.mts`, `parallel-waves.test.mts` | code.claude.com, platform.claude.com |
| `performance-engineer` | 2 | `budgets.json`, `lab-vitals.spec.mjs` | developer.mozilla.org, playwright.dev, web.dev |
| `qa-engineer` | 1 | `delayed-library.html`, `mock-console-api.spec.mjs`, `web-first-assertions.spec.mjs` | playwright.dev |
| `release-manager` | 2 | `incident-rollback.md`, `release-record.md` | docs.netlify.com, keepachangelog.com |
| `security-expert` | 4 | `allowlist.mts`, `allowlist.test.mts`, `password-hash.mts`, `password-hash.test.mts`, `session-and-csrf.mts`, `session-and-csrf.test.mts` | cheatsheetseries.owasp.org, docs.github.com, genai.owasp.org, supabase.com |
| `software-architect` | 1 | `adr-0001-static-front-end-plus-functions.md`, `interface-spec-proposal-approve.md` | adr.github.io, docs.astro.build, docs.netlify.com |
| `technical-writer` | 1 | `CHANGELOG.example.md`, `guide-set-environment-variables.md` | developers.google.com, diataxis.fr, keepachangelog.com |
| `ui-designer-apple-liquid-glass` | 3 | `glass-tab-bar.html`, `glass.spec.mjs`, `tokens.css` | developer.apple.com, developer.mozilla.org, playwright.dev |
| `ux-designer-apple-hig` | 2 | `console-approve-flow.md`, `save-for-offline-flow.md` | developer.apple.com |

## Historical examples
These describe the retired password gate. The shipped app uses Supabase Auth (ADR 0002/0003). Each carries a "HISTORICAL" header and is kept, with its passing test, as a reference for the pattern, not for this app:
- `security-expert`: `session-and-csrf.mts`, `password-hash.mts`, `docs/owasp-passwords-sessions-csrf.md`
- `netlify-engineer`: `member-gate.ts`, `member-gate.test.mts`

## Keeping it current
The `meta-agent` owns this folder. When a note is out of date, re-read the official page, update the note and its "read" date, re-run `npm test`, and record the change in `docs/expert-roster.md`.
