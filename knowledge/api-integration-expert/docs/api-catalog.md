# API catalog: every API The Solo Journal uses

Sources (read 2026-11-29): https://platform.claude.com/docs/en/api/messages/create · https://docs.github.com/en/rest · https://docs.netlify.com/build/data-and-storage/netlify-blobs/ · https://docs.netlify.com/build/functions/api/ · https://pagefind.app/docs/ · https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API · https://code.claude.com/docs/en/sub-agents

The catalog sets the official docs, the auth, the limits and the owner for each interface. Read the linked reference note before writing code against an API.

| API | Used for | Called from | Auth | Key limits | Official docs | Our note |
|---|---|---|---|---|---|---|
| **Claude Messages API** | Agent chat and jobs | `agent-chat`, `agent-run` functions | `ANTHROPIC_API_KEY` (SDK reads it) | Org rate limits, a 128 MB request, our daily token budget | https://platform.claude.com/docs/en/api/messages/create | `claude-api-reference.md` |
| **GitHub REST API** (contents, Git trees, commits, refs) | Read repo files; atomic approve commits | `_lib/github.ts` in functions | `GITHUB_TOKEN`, fine-grained, Contents only | 5,000 requests/h; 1 MB for full JSON contents | https://docs.github.com/en/rest | `github-rest-api-reference.md`, `github-fine-grained-tokens.md` |
| **Netlify Blobs** (`@netlify/blobs`) | Sessions, jobs, proposals, usage | Functions, edge functions | Automatic inside Netlify | Key ≤ 600 B, metadata ≤ 2 KB; use `strong` consistency | https://docs.netlify.com/build/data-and-storage/netlify-blobs/ | `../netlify-engineer/docs/netlify-functions-limits-env-blobs.md` |
| **Netlify Functions / Edge runtime** (`Request`, `Response`, `Context`) | All server code | — | — | 60 s, 15 min background | https://docs.netlify.com/build/functions/api/ | the Netlify engineer's notes |
| **Pagefind JS** | Static search | Browser, `/search/` | none | Static files | https://pagefind.app/docs/ | `../frontend-engineer/docs/pagefind-search.md` |
| **Browser platform APIs** (Service Worker, Cache Storage, `beforeinstallprompt`, `navigator.storage.persist`, Fetch streams) | Offline, install, chat streaming | Browser | none | Varies by browser (iOS has no `beforeinstallprompt`) | MDN | the mobile-pwa expert's notes |
| **Claude Code** (subagents, skills, settings) | The agent team itself | Developer machine | Claude Code login | — | https://code.claude.com/docs/en/sub-agents , https://code.claude.com/docs/en/skills | `../meta-agent/docs/claude-code-subagent-and-skill-formats.md` |

## Rules for every integration
1. **Official SDK first.** Use `@anthropic-ai/sdk` for Claude and `@netlify/blobs` for Blobs. GitHub is called with plain `fetch` and the documented headers; there's no SDK dependency in v1.
2. **Secrets only in Functions-scoped env vars.** The browser never calls Claude or GitHub. The Claude API itself refuses browser calls for some orgs: "CORS requests are not allowed."
3. **Wrap each API in one module** (`_lib/claude.ts`, `_lib/github.ts`, `_lib/blobs.ts`) with typed inputs and outputs, so tests can mock it in one place.
4. **Map errors to user-safe messages.** Log `request_id` (Claude) or `x-github-request-id` (GitHub), never credentials.
5. **Retries**: the Claude SDK retries for you (twice, following `x-should-retry` and `retry-after`). Don't add a second retry layer. For GitHub, retry only on 5xx with backoff, never on 409/422.
6. **Version pins**: GitHub `X-GitHub-Api-Version: 2026-03-10`. The Claude SDK sets `anthropic-version`. Pin npm versions in `package.json`.
7. **Re-check the docs** before using a feature you haven't used here before. Date your notes.
