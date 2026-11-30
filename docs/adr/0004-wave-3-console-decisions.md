# 0004. Wave 3: console decisions as shipped (no skills in prompts, text-only hand-off, CAS and locks in Blobs, gated overrides, one content schema)
Date: 2026-11-30   Status: accepted (Arlo; §4 and §6 record decisions by Rook and Atlas; §6 amended 2026-11-30 by Rook's ruling S1; §4 amended 2026-11-30 by Atlas's Supabase custom-domain decision)

## Context
Wave 2 built the console. Quinn shipped some changes from `docs/design/api.md`, mostly tighter security limits from Rook's checklist (`docs/security/console-threat-model.md`). The Wave 3 review also found one gap: `propose_changes` doesn't run the content schema. Each item below either amends ADR 0003 or settles a question left open in Wave 1. None adds a server, a database or a paid API. The only storage is Netlify Blobs, and Supabase is still used for auth only.

## Decision
1. **Console prompts don't include skills (v1).** Agent chat builds the system prompt from the agent file body, `Personality:`, the agent's `knowledge/<id>/docs|examples/` and the console preamble. It doesn't read the `skills:` field or `.claude/skills/`.
2. **The hand-off is text-only, and "Keep going" continues in the same chat.** The browser's history is context only: `sanitizeHistory()` keeps user and assistant text and drops tool and thinking blocks. A `handoff` event (deadline or 8-turn cap) returns that text-only history. The console's "Keep going" adds a fixed user message and POSTs `/api/agent-chat` again. This amends ADR 0003 §6. Background jobs are still deferred.
3. **Concurrency uses Blobs conditional writes, with no new service.** Proposal status changes away from `pending` (approve, reject) are compare-and-swap writes with `onlyIfMatch: <etag>`. New proposals use `onlyIfNew`. There is one open chat stream per user, held by a lock in a new `locks` store (strong consistency, key `chat/<userId>`, `{ expiresAt }`, 70 s TTL, released in `finally`). The daily budget is checked before every model turn.
4. **Upstream URL overrides are gated (Rook §3.5, T16).** `ANTHROPIC_BASE_URL` and `GITHUB_API_URL` count only when `ALLOW_TEST_OVERRIDES=1` and the deploy context isn't production. They must be https, or http on loopback. `_lib/config.ts` is the only place that reads env. The Anthropic client always gets an explicit `baseURL`. This refines ADR 0003 §4.
   - *Amended 2026-11-30 (Atlas's decision, recorded by Arlo):* outside test mode, `SUPABASE_URL` must be `https://<ref>.supabase.co`. The exception that let it equal `SUPABASE_CUSTOM_DOMAIN` is removed. `SUPABASE_CUSTOM_DOMAIN` stays optional and only adds `<it>/auth/v1` as an accepted token issuer. Why: Supabase's custom-domains page (updated Nov 25, 2026) says the project URL keeps working next to the custom domain, and it implies tokens keep the project issuer, so a custom-domain `SUPABASE_URL` could reject real tokens. Pinning also keeps the owner's bearer token on `*.supabase.co`. Rules and sources: docs/03 "Supabase custom domain".
5. **One content schema is shared by the build and `propose_changes` (new requirement).** `src/lib/content-schema.ts` becomes framework-free: it imports `z` from `zod`, not `astro/zod`. `astro/zod` in Astro 7.4.13 re-exports the root `zod` 4.6.7 package, and there's no nested copy, so it's the same instance. `src/content.config.ts` keeps using the module. A new `netlify/functions/_lib/content-check.ts` imports the same module. It parses front matter with `yaml` and runs the schema for the file's folder, for `create` and `update` of `content/<type>/<stem>.md`. It also requires `slug === <stem>` (the rule the templates already state) and that no other content folder has `<stem>.md`. Failures return field errors to the model as an `is_error` tool result. The schema module stays under `src/lib/`, which is in `WRITE_DENY`, so agents can't weaken the publishing gate.
6. **The write allow-list is content Markdown only (Atlas, Wave 2; Rook §3.8; narrowed by Rook's Wave 3 ruling S1).** `WRITE_ALLOW` is only `content/(blog|articles|trainings|resources)/<slug>.md`. `^docs\/guides\/` is in `WRITE_DENY`, because `docs/guides/` holds security runbooks (Supabase setup, deploy and rollback) that an injected agent could weaken. Owner guides are changed by Penn through a normal reviewed commit. All of `src/` is denied, so the Tier 2 templates in docs/04 are retired for v1. CSS and every doc under `docs/` aren't writable either.
   - *Amended 2026-11-30 (Rook S1, accepted by Atlas):* the Wave 2 wording also allowed `docs/guides/<slug>.md`. That rule is removed.
7. **Functions check their own method.** `config` has no `method`. Each function returns 405 with `Allow` itself, `OPTIONS` included.

## Consequences
- **Good:**
  - Prompts stay within the 150 KB cap, and every byte is something a console agent can act on.
  - A browser can't inject tool results.
  - Two Approve clicks or two tabs can't race.
  - Production can't be pointed at a mock.
  - Broken front matter is caught before review, not as a failed build after a commit to `main`.
- **Bad:**
  - After a hand-off the agent has lost its earlier tool results, so it re-reads the files it needs. This costs more tokens on long tasks.
  - The `locks` store is one more Blobs store. A crash leaves a lock for at most 70 s.
  - A crash during approve can leave a proposal in `committing` for good, and the owner has to ask the agent to propose again (docs/design/api.md, known gaps).
  - The functions bundle now imports one file from `src/lib/`, so a change to the content schema also changes what the console accepts. That's intended, and it needs a test on both sides.
- **Follow-ups:**
  - frontend-engineer (Remy): switch `src/lib/content-schema.ts` to `import { z } from "zod"`; confirm `astro build` still passes and errors still name the field.
  - content-strategist (Margo): confirm `slug === file name` is a content-model rule. If it is, the build should enforce it too, in `src/lib/content.ts`.
  - agent-console-engineer (Quinn): add `_lib/content-check.ts` and call it from the `propose_changes` handler, with tests (one valid file and several invalid ones per type).
  - Revisit §1 when a console agent needs a standard that lives only in a skill (see Alternatives).

## Alternatives considered
- **Add every skill in `skills:` to the prompt:** the skills are Claude Code build standards (functions, CSP, threat modelling, testing). Console agents can only propose Markdown in the four content folders, so those rules mostly describe work they can't do. Some of the instructions, like "edit `netlify.toml`", would conflict with the console preamble. They would also compete with the agent's own knowledge for the 150 KB cap and add input tokens to every turn. And `.claude/skills/**` would need adding to `included_files`.
- **A curated `console_skills:` list per agent, later:** the right shape if content agents (Hazel, Margo) need voice or editorial skills in chat. It needs its own small change to `_lib/agents.ts` and `included_files`.
- **Replay full tool blocks from the browser on hand-off (Wave 1 design):** the browser could forge `tool_result` content, so it was rejected (T11). Keeping the full conversation in Blobs per chat would avoid re-reads, but it adds a chat store and a key the browser must hold. Not worth it before background jobs.
- **Keep `docs/guides/<slug>.md` writable from the console:** the guides tell the owner how to set secrets, Supabase roles and rollbacks, so a prompt-injected edit there is a social-engineering path to a weaker setup. Rejected by Rook (S1). A separate, non-security guides folder could be opened later with its own ADR and security sign-off.
- **Netlify `config.method` routing:** less code, but the response for a wrong method isn't ours to shape or test.
- **Copy the content schema into `_lib/schemas.ts`:** two copies drift, and the drift would only show up as a failed build after an approved commit.
- **Leave the content check to the build:** the live site is safe, because Netlify keeps the previous deploy. But `main` is left broken, and every later approved change also fails to deploy until someone fixes it by hand.
