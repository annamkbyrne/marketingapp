# 3. Architecture: static Netlify site and Netlify Functions

> **v1 update (2026-11-29, Arlo):** this doc now reflects ADR 0002 (Supabase Auth for console sign-in) and ADR 0003 (public library, console at `/agents/`, `/api/config`, mock-friendly base URLs, `knowledge/` not console-writable, no background jobs in v1). The endpoint contracts are in [`docs/design/api.md`](design/api.md). Deferred pieces are kept below, marked **deferred**.
>
> **Wave 3 update (2026-11-30, Arlo):** the repo layout, `netlify.toml` excerpt, storage and env tables now match what shipped, and ADR 0004 is recorded (no skills in console prompts, text-only hand-off, compare-and-swap and a chat lock in Blobs, gated test overrides, one shared content schema).

## Overview

```
 Phone / browser                          Netlify                                   External
 ───────────────                          ───────                                   ────────
 PWA (static HTML/CSS/JS)  ──HTTPS──▶  CDN: static files (dist/), all public in v1
   service worker cache
 /agents/ console page
   supabase-js ─────────── sign-in (email+password, Google OAuth, PKCE) ───────────▶ Supabase Auth
   (session in browser)                                                              (auth only, no DB)
                            ──/api/*──▶  Functions (Node, TypeScript)                     ▲
                            + Bearer     config (public: supabaseUrl, anon key)           │ getUser(token)
                              token      agents-list ─┐                                   │ on every
                                         agent-chat (streaming, ≤60 s) ─┼─ verify ────────┘ console call
                                         proposal-get, proposal-reject ─┤  super_admin
                                         proposal-approve ──────────────┘
                                         agent-chat ──────────────────────────────────▶ Claude API
                                         agent-chat (read tools), proposal-get ───────▶ GitHub REST API
                                         proposal-approve ────────────────────────────▶ GitHub (commit to main)
                                         Netlify Blobs: proposals, usage, chat locks        │
                                         Continuous deployment ◀──── push to main ── GitHub repo
```

Everything a client reads is static. Functions exist only where a secret or a write is involved. The public site never calls Supabase; only the `/agents/` page does.

**Trust boundaries:** browser ↔ our Functions (bearer token, Origin check); Functions ↔ Supabase Auth (anon key, user's token); Functions ↔ Claude and GitHub (secret keys, Functions scope only); agent output ↔ repo (write allow-list + owner's Approve).

**Exception on record:** Supabase Auth is a third-party service, approved by the owner for console sign-in only (ADR 0002). It is not a database for us: no tables, no storage, no service-role key.

## Netlify facts this design depends on

| Fact | Value | Source |
|---|---|---|
| Synchronous function execution limit | **60 seconds** | Netlify Functions configuration |
| Streaming function limits | **60 seconds**, **20 MB** response | Netlify Functions API |
| How to stream | Return a `ReadableStream` as the `Response` body | Netlify Functions API |
| Background function limit | **15 minutes**; caller gets an empty **202**; no response body, no streaming | Background Functions |
| Background retries | On error, retry after 1 minute, then again 2 minutes later | Background Functions |
| Background declaration | `export const config = { background: true }` (or the older `-background` file-name suffix) | Background Functions |
| Scheduled function limit | 30 seconds | Functions configuration |
| Functions directory | `netlify/functions` | Functions configuration |
| Handler shape | `export default async (req: Request, context: Context) => Response` with `export const config = { path, method }` | Functions overview |
| Blobs | Key/value + files; `getStore` (site-wide, survives deploys) vs `getDeployStore` (per deploy); **eventual consistency by default (updates within 60 s)**, opt in with `consistency: "strong"`; object ≤ 5 GB, metadata ≤ 2 KB, key ≤ 600 bytes, no leading `/` | Netlify Blobs |
| Env vars for functions | Read with `process.env.NAME` (functions) or `Netlify.env.get` (edge functions); set the **Functions** scope; only UI/CLI/API variables (not `netlify.toml`) reach functions | Env vars overview, Functions env vars |
| Code-based rate limits | `config.rateLimit = { windowLimit, windowSize (s), aggregateBy: ["ip","domain"] }`, returns **429** or rewrites; Free/Personal: **2 rules per project**, Pro: 5 | Rate limiting |
| Site password protection | Pro plans (whole site, single shared password) | Password Protection |
| Custom headers (`netlify.toml` / `_headers`) | Static files only, not function or edge-function responses | Headers |
| Build hooks | POST to a unique URL triggers a build; `trigger_branch`, `trigger_title` | Build hooks |

## Repository layout

```
/
├─ netlify.toml
├─ package.json
├─ astro.config.mjs            # Astro, static output to dist/
├─ content/                    # Markdown + front matter (doc 1)
│  ├─ blog/  articles/  trainings/  resources/   # slugs unique across all four
├─ public/                     # copied as-is
│  ├─ manifest.webmanifest  sw.js  offline/index.html
│  ├─ icons/  screens/  scripts/pwa.js
│  └─ files/                   # downloadable resources (PDF, DOCX, XLSX), public in v1
├─ src/                        # page templates, components, styles, client JS
│  ├─ pages/
│  │  ├─ index.astro                  # /
│  │  ├─ library/index.astro          # /library/
│  │  ├─ library/[slug].astro         # /library/<slug>/
│  │  ├─ how-it-works.astro  resources.astro  guide.astro
│  │  └─ agents/index.astro           # /agents/ Agent Console (doc 4), owned by agent-console-engineer
│  ├─ layouts/  components/  styles/
│  └─ scripts/
│     └─ agents/                      # console client JS: supabase client, SSE reader, views
├─ netlify/
│  └─ functions/               # server code (TypeScript, .mts)
│     ├─ config.mts                   # GET  /api/config (public)
│     ├─ agents-list.mts              # GET  /api/agents
│     ├─ agent-chat.mts               # POST /api/agent-chat (streaming)
│     ├─ proposal-get.mts             # GET  /api/proposals/:id
│     ├─ proposal-approve.mts         # POST /api/proposals/:id/approve
│     ├─ proposal-reject.mts          # POST /api/proposals/:id/reject
│     └─ _lib/
│        ├─ auth.ts                   # requireSuperAdmin, checkOrigin (Supabase getUser)
│        ├─ http.ts                   # json(), error(), no-store headers
│        ├─ schemas.ts                # zod schemas for bodies and tool inputs
│        ├─ agents.ts  models.ts      # parse .claude/agents, model allow-list
│        ├─ prompt.ts                 # agent body + knowledge files, 150 KB cap
│        ├─ tools.ts  claude.ts       # tool loop, Anthropic client (ANTHROPIC_BASE_URL)
│        ├─ github.ts                 # GITHUB_API_URL base, read + commit
│        ├─ proposals.ts  diff.ts     # Blobs record, unified diffs
│        ├─ allowlist.ts              # write allow-list (security-expert)
│        └─ budget.ts                 # daily token budget
│  # deferred: agent-job.mts, agent-run.mts (background), job-status.mts, edge-functions/member-gate.ts
├─ .claude/agents/             # agent definitions (doc 4)
├─ knowledge/<agent>/docs|examples/   # agent reference notes; read into prompts, never console-writable
├─ tests/                      # doc 5
└─ docs/                       # these docs, adr/, design/
```

## Build

- **Static generator**: Astro (static output), decided for v1. Markdown content collections with a typed schema for the doc-1 fields, zero JS by default, and Decap CMS has an Astro guide. The output must be plain static files in `dist/`.
- **Build steps**: `astro build` (pages + `/content/index.json`) then `npx pagefind --site dist` (search index).
- **Schema validation at build time**: reject content missing required fields (`title`, `summary`, `outcome`, `type`, `access`, `hero_alt` when `hero_image` is set). An agent proposal that breaks the schema fails the build, and Netlify keeps the previous deploy live.

```toml
# netlify.toml
[build]
  command = "npm run build"
  publish = "dist"

[functions]
  directory = "netlify/functions"
  node_bundler = "esbuild"
  # agents-list and agent-chat read these at runtime (agent files + their knowledge, ADR 0003)
  included_files = [".claude/agents/**", "knowledge/*/docs/**", "knowledge/*/examples/**"]

# member-gate edge functions on /library/*, /files/*: deferred (library is public in v1, ADR 0003)

[[headers]]
  for = "/*"
  [headers.values]
    # <project-ref> is the owner's Supabase project; supabase-js on /agents/ calls it (ADR 0002)
    Content-Security-Policy = "default-src 'self'; img-src 'self' data:; connect-src 'self' https://<project-ref>.supabase.co; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
    Referrer-Policy = "strict-origin-when-cross-origin"
    X-Content-Type-Options = "nosniff"
    Permissions-Policy = "camera=(), microphone=(), geolocation=()"
[[headers]]
  for = "/sw.js"
  [headers.values]
    Cache-Control = "no-cache"
```

> **Correction (2026-11-29):** Netlify's custom headers "apply only to files Netlify serves from our own backing store", so a `[[headers]]` rule for `/api/*` would not reach function responses. Every function sets its own `cache-control: no-store` and security headers instead (see `knowledge/netlify-engineer/docs/netlify-headers-edge-functions-deploys.md`).

`connect-src` is `'self'` plus the one Supabase project origin: the browser talks to our own functions and, on `/agents/` only, to Supabase Auth. It never calls Claude or GitHub directly. Google sign-in is a top-level redirect (to Supabase, then Google, then back to `/agents/`), not a fetch, so it needs no extra CSP source. Changing the CSP needs security sign-off.

## Routes

| Path | Served by | Access |
|---|---|---|
| `/` | static (home; tagline "Resources and tools to help you create a profitable business") | everyone |
| `/library/`, `/library/<slug>/` | static | everyone in v1 (ADR 0003) |
| `/files/*` | static | everyone in v1 |
| `/how-it-works/`, `/resources/`, `/guide/` | static | everyone |
| `/offline/` | static (`public/offline/index.html`), served by the service worker as the fallback | everyone |
| `/content/index.json` | static | everyone |
| `/agents/` | static console page with its own Supabase sign-in panel; every API call it makes needs a `super_admin` bearer token | owner |
| `/api/config` | function | everyone (public values only) |
| `/api/agents`, `/api/agent-chat`, `/api/proposals/:id`, `/api/proposals/:id/approve`, `/api/proposals/:id/reject` | functions | `super_admin` (contracts in [`docs/design/api.md`](design/api.md)) |

There is no `/login/` and no `/console/` in v1.

## Member access (clients): deferred

**v1: the library is public** (ADR 0003). The options below stay as the design for when the owner decides. A member session must never grant console access; console access is only the Supabase `super_admin` role.

Static files on a CDN are public unless something checks the request first. Options, simplest first:

1. **Function-based shared password (works on Free plan; recommended start)**: `POST /api/auth/login` with the member password → compare with `MEMBER_PASSWORD_HASH` → set a signed, `HttpOnly; Secure; SameSite=Lax` cookie `sj_member` (30-day expiry). The `member-gate` edge function verifies the cookie's HMAC signature with `SESSION_SECRET` and redirects to `/login/` if it is missing. Rotate the password to cut off former clients.
2. **Netlify Password Protection** (Pro plan): one shared password for the whole site, set in the UI. Simplest to run, but it also covers public preview pages and doesn't give separate owner/member roles.
3. **Individual logins (later)**: per-client accounts with an identity provider, so access can be revoked per person and tied to payment. Supabase Auth, already used for the console, is the obvious candidate (needs its own ADR). Bigger change; decide when the client list grows.

The service worker must not cache the login response or `/api/*` (doc 2). Members-only pages cached on a device stay readable offline on that device; that's intended.

## Storage (Netlify Blobs)

| Store | Keys | Consistency | Contents |
|---|---|---|---|
| `proposals` | `<proposalId>` (`p_…`) | strong | `ProposalRecord`: `{ id, version, status: pending|committing|committed|rejected|conflict, agentId, summary, files: [{path, action, content?, baseSha}], baseCommit, createdAt, createdBy, decidedAt?, decidedBy?, commitSha?, commitUrl?, conflictPaths? }`. Full type and transitions in [`docs/design/api.md`](design/api.md) |
| `usage` | `day/<YYYY-MM-DD>` (UTC) | strong | `{ inputTokens, outputTokens, requests }` for the daily budget |
| `jobs` (**deferred**) | `<jobId>` | strong | `{ status: queued|running|done|paused|error, agent, attempts, events: [...], proposalId?, error? }` |

There is no `sessions` store: console sessions live in Supabase Auth (ADR 0002), and every request is checked live with `getUser`.

Use `getStore({ name, consistency: "strong" })` for all of these: eventual consistency (up to 60 s) could let an approval read an old proposal, or a job poll see stale status.

## Environment variables (Netlify UI → Functions scope only)

**v1:**

| Name | Used by | Secret | Notes |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | agent-chat | **yes** | Never in the build scope, never in client code |
| `GITHUB_TOKEN` | agent-chat (read tools), proposal-get, proposal-approve | **yes** | Fine-grained PAT, this repo only, Contents read/write (doc 4) |
| `GITHUB_REPO` | same | no | `annamkbyrne/marketingapp` |
| `GITHUB_BRANCH` | same | no | `main` |
| `SUPABASE_URL` | config, every console function (`getUser`) | no | `https://<project-ref>.supabase.co`; can point at a mock in tests |
| `SUPABASE_ANON_KEY` | config, every console function | no (public by design) | Returned to the browser by `/api/config`. Never set `SUPABASE_SERVICE_ROLE_KEY` |
| `DAILY_TOKEN_BUDGET` | budget check | no | Optional; default `2000000` |

**Tests and local only** (never set in production; ADR 0003):

| Name | Default | Purpose |
|---|---|---|
| `ANTHROPIC_BASE_URL` | SDK default | Point `@anthropic-ai/sdk` at a mock server |
| `GITHUB_API_URL` | `https://api.github.com` | Point the GitHub client at a mock server |

**Deferred** (not set in v1):

| Name | Was for | Status |
|---|---|---|
| `ADMIN_PASSWORD_HASH` | console password gate | **Removed**, replaced by Supabase Auth (ADR 0002) |
| `MEMBER_PASSWORD_HASH` | member login | Deferred until member access is decided |
| `SESSION_SECRET` | member cookie HMAC | Deferred with member access |
| `INTERNAL_JOB_SECRET` | agent-job → agent-run | Deferred with background jobs |

Keeping secrets **out of the Builds scope** matters: the build runs code from the repo, and agents can propose repo changes. If a secret isn't available at build time, a malicious or mistaken build script can't print it into the site or the build log.

## Deploys

- The Netlify site is linked to this GitHub repo with **continuous deployment on `main`**: every push to `main` builds and deploys. An approved agent commit to `main` therefore triggers the redeploy with no extra step.
- **Build hook** (optional): only needed if commits go somewhere without continuous deployment. Treat the hook URL as a secret (anyone with it can trigger builds).
- **Deploy Previews** for pull requests are useful if the owner later prefers "approve opens a PR" instead of "approve commits to main" (doc 4 lists this as the safer variant).
- **Rollback**: Netlify keeps previous deploys; the owner can publish an earlier deploy instantly, and a failed build never replaces the live site.

## Free, open-source pieces

| Need | Choice | License |
|---|---|---|
| Static site generator | Astro (or Eleventy) | MIT |
| Search | Pagefind | MIT |
| Optional CMS UI | Decap CMS | MIT |
| Optional SW helper | Workbox | MIT |
| Markdown front-matter parsing in functions | `gray-matter` or `yaml` | MIT / ISC |
| Validation | `zod` | MIT |
| Console sign-in client and server check | `@supabase/supabase-js` | MIT |
| Unified diffs for proposal review | `diff` | BSD-3-Clause |

The Claude API (paid, usage-based) and GitHub REST API (free for this use) are the only external APIs the Functions call for work. Supabase Auth is the one external service for console sign-in (owner-approved exception, ADR 0002); its plan and limits must be checked before launch.

## Decision records

- [ADR 0001](adr/0001-static-front-end-plus-functions.md): static front end + Functions, no other servers.
- [ADR 0002](adr/0002-supabase-auth-for-console.md): Supabase Auth for console sign-in.
- [ADR 0003](adr/0003-v1-build-decisions.md): v1 build decisions.

## Sources

- Netlify Functions overview: https://docs.netlify.com/build/functions/overview/
- Netlify Functions API (streaming): https://docs.netlify.com/build/functions/api/
- Netlify Functions configuration (limits, directory, bundler): https://docs.netlify.com/build/functions/configuration/
- Netlify Background Functions: https://docs.netlify.com/build/functions/background-functions/
- Netlify Blobs: https://docs.netlify.com/build/data-and-storage/netlify-blobs/
- Netlify environment variables: https://docs.netlify.com/build/environment-variables/overview/ , https://docs.netlify.com/build/functions/environment-variables/
- Netlify rate limiting: https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/
- Netlify Password Protection: https://docs.netlify.com/manage/security/secure-access-to-sites/password-protection/
- Netlify build hooks: https://docs.netlify.com/build/configure-builds/build-hooks/
- Decap CMS with Astro: https://docs.astro.build/en/guides/cms/decap-cms/
- Supabase Auth (getUser, app_metadata, Google sign-in): https://supabase.com/docs/guides/auth , https://supabase.com/docs/reference/javascript/auth-getuser . **Not re-read for this update**; check before build (ADR 0002 follow-ups).
