# 3. Architecture: static Netlify site and Netlify Functions

> **v1 update (2026-11-29, Arlo):** this doc now reflects ADR 0002 (Supabase Auth for console sign-in) and ADR 0003 (public library, console at `/agents/`, `/api/config`, mock-friendly base URLs, `knowledge/` not console-writable, no background jobs in v1). The endpoint contracts are in [`docs/design/api.md`](design/api.md). Deferred pieces are kept below, marked **deferred**.
>
> **Wave 3 update (2026-11-30, Arlo):** the repo layout, `netlify.toml` excerpt, storage and env tables now match what shipped, and ADR 0004 is recorded (no skills in console prompts, text-only hand-off, compare-and-swap and a chat lock in Blobs, gated test overrides, one shared content schema).
>
> **Supabase custom domain update (2026-11-30, Arlo):** one form only. `SUPABASE_URL` is always the project URL, and `SUPABASE_CUSTOM_DOMAIN` is optional (Atlas's decision, from Supabase's custom-domains page; ADR 0004 §4 amended).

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
├─ content/                    # Markdown + front matter (doc 1); _templates/ is not loaded
│  ├─ blog/  articles/  trainings/  resources/   # slug = file name, unique across all four
├─ public/                     # copied as-is (mobile-pwa-expert)
│  ├─ manifest.webmanifest  sw.js  offline/index.html
│  ├─ icons/  scripts/pwa.js
│  └─ files/                   # downloadable resources (PDF, DOCX, XLSX), public in v1
├─ src/                        # page templates, components, styles, client JS (frontend-engineer)
│  ├─ content.config.ts               # collections; uses lib/content-schema.ts
│  ├─ lib/
│  │  ├─ content-schema.ts            # THE content schema: build gate + propose_changes (ADR 0004 §5)
│  │  ├─ content.ts                   # all items, duplicate-slug check
│  │  └─ no-raw-html.mjs              # Markdown raw-HTML guard
│  ├─ pages/
│  │  ├─ index.astro  404.astro       # /
│  │  ├─ library/index.astro          # /library/
│  │  ├─ library/[slug].astro         # /library/<slug>/
│  │  ├─ how-it-works.astro  resources.astro  guide.astro   # guide renders src/guide/guide.md
│  │  ├─ content/index.json.ts        # /content/index.json
│  │  └─ agents/index.astro           # /agents/ Agent Console shell (agent-console-engineer)
│  ├─ console/                        # console client: console.js, sse.js, diff.js, copy.js, console.css
│  ├─ guide/guide.md                  # the owner's guide (technical-writer)
│  ├─ layouts/  components/  styles/  scripts/
├─ netlify/
│  └─ functions/               # server code (TypeScript, .mts), agent-console-engineer
│     ├─ config.mts                   # GET  /api/config (public)
│     ├─ agents-list.mts              # GET  /api/agents
│     ├─ agent-chat.mts               # POST /api/agent-chat (streaming); read tools + propose handler
│     ├─ proposal-get.mts             # GET  /api/proposals/:id (diff with `diff`)
│     ├─ proposal-approve.mts         # POST /api/proposals/:id/approve
│     ├─ proposal-reject.mts          # POST /api/proposals/:id/reject
│     └─ _lib/
│        ├─ config.ts                 # the only reader of process.env; override gating (ADR 0004 §4)
│        ├─ http.ts                   # secureHeaders, errorResponse, guards, logEvent, requireOwner
│        ├─ supabase-auth.ts          # requireSuperAdmin: getUser + app_metadata.role
│        ├─ schemas.ts                # zod: chat body, tool inputs, stored records; sanitizeHistory
│        ├─ agents.ts                 # parse .claude/agents, knowledge selection, system prompt
│        ├─ claude.ts                 # model allow-list, Anthropic client, streaming tool loop
│        ├─ github.ts                 # reads, approveAndCommit (Git Data API)
│        ├─ blobs.ts                  # the only @netlify/blobs importer: proposals, usage, locks, CAS
│        ├─ allowlist.ts              # write allow-list + content scan (security-expert sign-off)
│        └─ content-check.ts          # REQUIRED, not yet built: runs src/lib/content-schema.ts (ADR 0004 §5)
│  # deferred: agent-job.mts, agent-run.mts (background), job-status.mts, edge-functions/member-gate.ts
├─ scripts/                    # build helpers + local harness (never deployed): local-server, mock-services,
│                              # dev-local, scan-secrets, make-worksheets
├─ .claude/agents/             # agent definitions (doc 4)
├─ knowledge/<agent>/docs|examples/   # agent reference notes; read into prompts, never console-writable
├─ tests/unit/{functions,lib}/ # doc 5
└─ docs/                       # these docs, adr/, design/, security/, guides/
```

**Module boundaries (Wave 3).** The functions may import from `src/lib/content-schema.ts` and nothing else under `src/`. `src/` never imports from `netlify/`. The scripts under `scripts/` are local tools; `netlify.toml` doesn't reference them and they are not a server in production.

## Build

- **Static generator**: Astro (static output), decided for v1. Markdown content collections with a typed schema for the doc-1 fields, zero JS by default, and Decap CMS has an Astro guide. The output must be plain static files in `dist/`.
- **Build steps**: `astro build` (pages + `/content/index.json`) then `npx pagefind --site dist` (search index).
- **Schema validation at build time**: reject content missing required fields (`title`, `summary`, `outcome`, `type`, `access`, `hero_alt` when `hero_image` is set). The schema lives in `src/lib/content-schema.ts`, and **the same module** runs in `propose_changes` (ADR 0004 §5; not yet built), so broken front matter is refused before review. The build stays the final gate: if it fails, Netlify keeps the previous deploy live, but `main` stays broken until a fix lands, which is why the propose-time check matters.

`netlify.toml` (owner netlify-engineer) is the source of truth. The parts this design depends on:

```toml
[build]
  command = "npm run build"        # astro build && pagefind --site dist
  publish = "dist"
[build.environment]
  NODE_VERSION = "22"

[functions]
  directory = "netlify/functions"
  node_bundler = "esbuild"
  # agents-list and agent-chat read these at runtime (agent files + their knowledge, ADR 0003).
  # .claude/skills/** is deliberately NOT included (ADR 0004 §1).
  included_files = [".claude/agents/**", "knowledge/*/docs/**", "knowledge/*/examples/**",
                    "!**/node_modules/**", "!**/*.png", "!**/*.jpg", "!**/*.webp"]

# member-gate edge functions on /library/*, /files/*: deferred (library is public in v1, ADR 0003)

[[headers]]
  for = "/*"
  [headers.values]
    # 'wasm-unsafe-eval' lets Pagefind compile its WebAssembly; it does not allow JS eval.
    # connect-src https://*.supabase.co is the v1 default. TODO(owner) at go-live: pin it to BOTH origins:
    # the exact https://<project-ref>.supabase.co (always, it is SUPABASE_URL) AND, if one is used, the
    # Supabase custom domain (SUPABASE_CUSTOM_DOMAIN). Never the custom domain alone (Rook §3.6, docs/03 below).
    # frame-src 'none': no iframes. upgrade-insecure-requests: stray http:// subresources load over https.
    # HSTS has NO includeSubDomains until the owner confirms every subdomain of the custom domain is HTTPS.
    Content-Security-Policy = "default-src 'self'; script-src 'self' 'wasm-unsafe-eval'; object-src 'none'; base-uri 'none'; img-src 'self' data:; font-src 'self'; manifest-src 'self'; worker-src 'self'; connect-src 'self' https://*.supabase.co; style-src 'self' 'unsafe-inline'; frame-src 'none'; frame-ancestors 'none'; form-action 'self'; upgrade-insecure-requests"
    Referrer-Policy = "strict-origin-when-cross-origin"
    X-Content-Type-Options = "nosniff"
    X-Frame-Options = "DENY"
    Permissions-Policy = "camera=(), microphone=(), geolocation=()"
    Cross-Origin-Opener-Policy = "same-origin"
    Strict-Transport-Security = "max-age=31536000"
[[headers]]
  for = "/sw.js"                   # no-cache; also /manifest.webmanifest and /pagefind/* revalidate,
  [headers.values]                 # /_astro/* is immutable for a year
    Cache-Control = "no-cache"
```

> **Correction (2026-11-29):** Netlify's custom headers "apply only to files Netlify serves from our own backing store", so a `[[headers]]` rule for `/api/*` would not reach function responses. Every function sets its own `cache-control: no-store` and security headers instead (see `knowledge/netlify-engineer/docs/netlify-headers-edge-functions-deploys.md`).

`connect-src` is `'self'` plus Supabase (today `https://*.supabase.co`; the go-live target is the exact origin or origins the browser calls, see `SUPABASE_URL` below): the browser talks to our own functions and, on `/agents/` only, to Supabase Auth. If a Supabase custom domain is used, `connect-src` lists it too, next to the project origin (see "Supabase custom domain" below). It never calls Claude or GitHub directly. Google sign-in is a top-level redirect (to Supabase, then Google, then back to `/agents/`), not a fetch, so it needs no extra CSP source. Changing the CSP needs security sign-off.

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
| `usage` | `day/<YYYY-MM-DD>` (UTC) | strong | `{ inputTokens, outputTokens, requests }` for the daily budget (`requests` counts model turns) |
| `locks` | `chat/<userId>` | strong | `{ expiresAt }`: one open chat stream per user, 70 s TTL (ADR 0004 §3) |
| `jobs` (**deferred**) | `<jobId>` | strong | `{ status: queued|running|done|paused|error, agent, attempts, events: [...], proposalId?, error? }` |

There is no `sessions` store: console sessions live in Supabase Auth (ADR 0002), and every request is checked live with `getUser`.

Use `getStore({ name, consistency: "strong" })` for all of these: eventual consistency (up to 60 s) could let an approval read an old proposal, or a job poll see stale status. All access goes through `netlify/functions/_lib/blobs.ts`. Status changes and lock takeovers are conditional writes (`onlyIfNew`, `onlyIfMatch` with the etag), supported by the installed `@netlify/blobs` 11.1.12. That was checked in the package's type definitions, not yet in Netlify's docs.

## Environment variables (Netlify UI → Functions scope only)

**v1:**

| Name | Used by | Secret | Notes |
|---|---|---|---|
| `ANTHROPIC_API_KEY` | agent-chat | **yes** | Never in the build scope, never in client code |
| `GITHUB_TOKEN` | agent-chat (read tools), proposal-get, proposal-approve | **yes** | Fine-grained PAT, this repo only, Contents read/write (doc 4) |
| `GITHUB_REPO` | same | no | `annamkbyrne/marketingapp` |
| `GITHUB_BRANCH` | same | no | `main` |
| `SUPABASE_URL` | config, every console function (`getUser`), and the browser (returned by `/api/config`) | no | **Always the project URL** `https://<project-ref>.supabase.co`, with or without a custom domain (see below). Anything else is rejected: 503 `not_configured`, log `config_invalid`. Local mock only when test overrides are allowed |
| `SUPABASE_ANON_KEY` | config, every console function | no (public by design) | Returned to the browser by `/api/config`. Never set `SUPABASE_SERVICE_ROLE_KEY` |
| `DAILY_TOKEN_BUDGET` | budget check | no | Optional; default `2000000` |
| `CONSOLE_OWNER_IDS` | every console function | no | Optional comma-separated Supabase user ids, on top of the role check |
| `SUPABASE_CUSTOM_DOMAIN` | config, every console function | no | Optional. The Supabase custom domain as an `https://` origin, no path (for example `https://auth.example.com`). The functions never call it. It does one thing: it adds a second accepted token issuer. Leave it unset if there is no custom domain |

All functions read env only through `netlify/functions/_lib/config.ts`.

**Supabase custom domain: one form only** (Atlas's decision, 2026-11-30; code: `_lib/config.ts` `supabaseUrlOk`, `_lib/http.ts` `tokenPrefilter`; issuer rule by Rook, Wave 3):

| Setup | `SUPABASE_URL` | `SUPABASE_CUSTOM_DOMAIN` | `connect-src` must include |
|---|---|---|---|
| No custom domain (v1 default) | `https://<project-ref>.supabase.co` | unset | `https://<project-ref>.supabase.co` |
| Custom domain | `https://<project-ref>.supabase.co` (unchanged) | the custom domain, e.g. `https://auth.example.com` | `https://<project-ref>.supabase.co` **and** the custom domain |

The earlier "recommended form", with `SUPABASE_URL` set to the custom domain, is **dropped**. `config.ts` now rejects any `SUPABASE_URL` that isn't `https://<ref>.supabase.co` (Atlas, 2026-11-30; implemented in `_lib/config.ts` `supabaseUrlOk`). Outside test mode there is no exception for a custom domain. A custom-domain `SUPABASE_URL` gets 503 `not_configured` and the log line `config_invalid`.

**What Supabase states** (source: https://supabase.com/docs/guides/platform/custom-domains, page "Updated Nov 25, 2026", read 2026-11-30 by Atlas):
- The API is served on the custom domain "alongside `<project-ref>.supabase.co`". The project domain "remains active" and "continues to work", and the two can be used "interchangeably".
- "Supabase Auth will use the custom domain immediately once activated. OAuth flows will advertise the custom domain as a callback URL." So the owner's domain appears in Google sign-in without changing `SUPABASE_URL`.
- Google OAuth needs **both** callback URLs registered: `https://<project-ref>.supabase.co/auth/v1/callback` **and** `https://<custom-domain>/auth/v1/callback`.
- A custom domain is a paid add-on on a paid plan. It must be a subdomain, uses a CNAME, and a project can have only one.

**Rules that follow:**
- **`SUPABASE_URL` is the project URL.** The functions call `getUser` on it. `/api/config` gives it to the browser's supabase-js. Pinning it to `*.supabase.co` means one bad paste can't send the owner's bearer token to another host.
- **`SUPABASE_CUSTOM_DOMAIN` is optional and only widens the issuer check.** The JWT pre-check accepts `iss` equal to `${SUPABASE_URL}/auth/v1` or, when set, `${SUPABASE_CUSTOM_DOMAIN}/auth/v1` (Rook's ruling; `_lib/http.ts` `tokenPrecheck`). The pre-check can only reject; `getUser` is still the real check. It always runs, under test overrides too (Rook S4). It must be an `https://` origin with no path. If it is invalid, it is ignored and `config_invalid` is logged, so only the project issuer is accepted. `/api/config` does not return it in v1, and the browser keeps using `SUPABASE_URL`.
- **`connect-src` lists both origins.** It costs nothing (same project), and it covers any call supabase-js or Supabase Auth makes on the custom domain.

**Implied, not stated: the token issuer.** The page doesn't say which `iss` tokens carry once a custom domain is active. One note implies it stays the project issuer `https://<project-ref>.supabase.co/auth/v1`: "MCP servers that use Supabase Auth need `authorizationServer` set explicitly to the project Auth issuer, not the custom domain." The one form accepts either issuer, so the console works whichever is true. That is why the old form was dropped: it would have accepted only the custom-domain issuer and could have rejected real tokens. **Check on the Deploy Preview:** sign in, decode one access token's payload, and record its `iss` here. If tokens carry the project issuer, `SUPABASE_CUSTOM_DOMAIN` is only a harmless extra. A wrong issuer shows up as 401 with log reason `bad_token_iss` on every console call.

**Tests and local only** (never set on Netlify in any context; ADR 0003 §4 as refined by ADR 0004 §4):

| Name | Default | Purpose |
|---|---|---|
| `ALLOW_TEST_OVERRIDES` | unset | Must be `1`, and the deploy context must not be `production`, for the two below to be honoured; otherwise they are ignored and `override_ignored` is logged |
| `ANTHROPIC_BASE_URL` | `https://api.anthropic.com` (always passed explicitly) | Point `@anthropic-ai/sdk` at a mock server |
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
| Markdown front-matter parsing in functions | `yaml` | ISC |
| Validation | `zod` | MIT |
| Console sign-in client and server check | `@supabase/supabase-js` | MIT |
| Unified diffs for proposal review | `diff` | BSD-3-Clause |

The Claude API (paid, usage-based) and GitHub REST API (free for this use) are the only external APIs the Functions call for work. Supabase Auth is the one external service for console sign-in (owner-approved exception, ADR 0002); its plan and limits must be checked before launch.

## Decision records

- [ADR 0001](adr/0001-static-front-end-plus-functions.md): static front end + Functions, no other servers.
- [ADR 0002](adr/0002-supabase-auth-for-console.md): Supabase Auth for console sign-in.
- [ADR 0003](adr/0003-v1-build-decisions.md): v1 build decisions.
- [ADR 0004](adr/0004-wave-3-console-decisions.md): Wave 3 console decisions (no skills in prompts, text-only hand-off, CAS and locks in Blobs, gated overrides, one content schema, narrowed allow-list).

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
