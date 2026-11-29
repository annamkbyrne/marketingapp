---
name: netlify-functions
description: "Write and configure Netlify Functions in TypeScript within platform limits. Use when creating or changing anything in netlify/functions."
user-invocable: false
metadata:
  roster-id: S12
  used-by: "software-architect, api-integration-expert, security-expert, agent-console-engineer, netlify-engineer"
---
# Netlify Functions

Source: Netlify docs (read 2026-11-29; re-check limits before relying on them).

- Location `netlify/functions/*.mts`; handler `export default async (req: Request, context: Context) => Response`.
- `export const config: Config = { path: "/api/...", method: "POST", rateLimit: {...} }`.
- Limits: synchronous **60 s**; streaming **60 s and 20 MB** (return a `ReadableStream` body); background **15 min** (`background: true`, caller gets 202, no body); scheduled 30 s.
- Env vars: `process.env.NAME` in functions (`Netlify.env.get` in edge functions); only UI/CLI/API variables with **Functions** scope reach them.
- Code-based rate limits: `rateLimit: { windowLimit, windowSize, aggregateBy: ["ip","domain"] }` → 429. Free/Personal allow 2 rules per project.
- Every function: validate input (zod), check auth first, return generic errors to the client, log details server-side without secrets, set `cache-control: no-store`.
- Shared code in `netlify/functions/_lib/`. Files read at runtime (like `.claude/agents/**`) need `included_files` in `netlify.toml`.
