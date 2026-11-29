# 0003. v1 build decisions: public library, /agents/, runtime config, mockable APIs, knowledge/ read-only
Date: 2026-11-29   Status: accepted (binding decisions from the orchestrator, recorded by Arlo)

## Context
Wave 1 of the build needs a few small decisions settled so that eight experts can work in parallel without guessing. Each one is small; together they change docs/03 and docs/04, so they are recorded here in one place. None of them adds a server, a database or a paid content API.

## Decision
1. **The library is public in v1.** `/library/`, `/library/<slug>/` and `/files/*` are plain static files with no `member-gate` edge function. The `access` field stays in the content schema, but every published item is treated as public until the owner answers the member-access question (docs/README open question 1). `MEMBER_PASSWORD_HASH`, `SESSION_SECRET` and `member-gate` are **deferred**, not deleted from the design.
2. **The console lives at `/agents/`**, not `/console/`. It is one static page with its own sign-in panel (ADR 0002) and in-page views (list, chat, review, result). There is no separate `/login/` page in v1. The service worker never caches `/api/*` or console data; it may cache the `/agents/` HTML shell.
3. **Runtime config through `GET /api/config`.** The browser gets `supabaseUrl` and `supabaseAnonKey` from a public function at runtime instead of having them baked into the build. One build works on every deploy context, and the build scope needs no Supabase variables. Only values that are public by design may ever be added to this endpoint.
4. **Mock-friendly base URLs.** `ANTHROPIC_BASE_URL` (honoured by `@anthropic-ai/sdk`), `GITHUB_API_URL` (default `https://api.github.com`) and `SUPABASE_URL` can point at local mock servers, so function and end-to-end tests never call the real Claude API, GitHub or Supabase. They are not set in production. The GitHub client builds every URL from `GITHUB_API_URL`; no code hard-codes `api.github.com`.
5. **`knowledge/` is not writable from the console.** Agent chat builds each agent's system prompt from `.claude/agents/<id>.md` plus `knowledge/<id>/docs/` and `knowledge/<id>/examples/`. An agent that could edit `knowledge/` could rewrite its own (or another agent's) instructions and have them take effect on the next deploy. So `^knowledge\//` joins `WRITE_DENY` in `netlify/functions/_lib/allowlist.ts`, alongside `.claude/`. Knowledge changes go through a reviewed Claude Code commit, like `.claude/`.
6. **No background jobs in v1.** Chat streams inside one function call with a 45 s deadline. When the deadline or the 8-turn cap is reached, the stream sends `handoff` with the conversation so far, and the browser continues with another `POST /api/agent-chat`. `agent-job`, `agent-run`, `GET /api/jobs/:id` and `INTERNAL_JOB_SECRET` are **deferred** (docs/04 §4.3 stays as the design for when they are needed).
7. **The console path in the allow-list follows the move**: `WRITE_DENY` denies `^src\/pages\/agents` (and keeps `^src\/pages\/console\/`), and the Tier 2 template pattern excludes `agents` as well as `console`.

## Consequences
- **Good:** fewer moving parts for v1 (no edge function, no member cookies, no job store). One build for all contexts. Tests are fully offline. Agents can't change the knowledge that shapes their own prompts.
- **Bad:** anything in the library or `/files/` is readable by anyone with the URL until a member gate exists. The owner must not publish paid-only material in v1. Long multi-file agent work needs several chat turns until background jobs arrive.
- **Follow-ups:**
  - Owner: answer the member-access question; then a new ADR re-enables `member-gate` (or uses Supabase for members).
  - security-expert: add `^knowledge\//` and `^src\/pages\/agents` to `WRITE_DENY`, with tests.
  - netlify-engineer: `included_files` must add `knowledge/*/docs/**` and `knowledge/*/examples/**` next to `.claude/agents/**`.
  - qa-engineer: docs/05 tests that mention the admin cookie, CSRF token, member cookie and `agent-run` change to the bearer-token cases in `docs/design/api.md`.

## Alternatives considered
- **Keep the shared member password in v1:** more work and an open owner question; nothing in v1 content is paid-only.
- **Keep `/console/`:** the owner's sitemap names the page "Agents"; one path avoids two names for one thing.
- **Bake Supabase values into the build (`PUBLIC_*` env vars):** works, but needs build-scope variables and a rebuild per change; runtime config is one tiny function.
- **Let agents edit `knowledge/` (it's only Markdown):** it is prompt input, so editing it is self-modification of agent behaviour; the reviewed-commit path is safer.
- **Ship background jobs now:** adds a public internal endpoint, a shared secret and a job store before we know chats need it.
