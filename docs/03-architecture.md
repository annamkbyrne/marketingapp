# 3. Architecture: static Netlify site and Netlify Functions

> **v1 update (2026-11-29, Arlo):** this doc now reflects ADR 0002 (Supabase Auth for console sign-in) and ADR 0003 (public library, console at `/agents/`, `/api/config`, mock-friendly base URLs, `knowledge/` not console-writable, no background jobs in v1). The endpoint contracts are in [`docs/design/api.md`](design/api.md). Deferred pieces are kept below, marked **deferred**.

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
                                         Netlify Blobs: proposals, usage counters           │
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
├─ astro.config.mjs            # or another static generator; see "Build" below
├─ content/                    # Markdown + front matter (doc 1)
│  ├─ blog/  articles/  trainings/  resources/
├─ public/                     # copied as-is
│  ├─ manifest.webmanifest  sw.js  offline/index.html
│  ├─ icons/  screens/
│  └─ files/                   # downloadable resources (PDF, DOCX, XLSX)
├─ src/                        # page templates, components, styles, client JS
│  ├─ pages/  layouts/  components/  styles/  scripts/
│  └─ pages/console/           # Agent Console UI (doc 4)
├─ netlify/
│  ├─ functions/               # server code (TypeScript, .mts)
│  │  ├─ auth-login.mts  auth-logout.mts
│  │  ├─ agents-list.mts
│  │  ├─ agent-chat.mts               # streaming
│  │  ├─ agent-job.mts                # starts a long job
│  │  ├─ agent-run.mts                # config.background = true
│  │  ├─ job-status.mts
│  │  ├─ proposal-get.mts  proposal-approve.mts  proposal-reject.mts
│  │  └─ _lib/  (session.ts, agents.ts, allowlist.ts, github.ts, claude.ts, budget.ts)
│  └─ edge-functions/
│     └─ member-gate.ts
├─ .claude/agents/             # agent definitions (doc 4)
├─ tests/                      # doc 5
└─ docs/                       # these docs
```

## Build

- **Static generator**: Astro (static output) is a good fit: Markdown content collections with a typed schema for the doc-1 fields, zero JS by default, and Decap CMS has an Astro guide. Eleventy or plain Vite also work. The building agents may choose, but the output must be plain static files in `dist/`.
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
  included_files = [".claude/agents/**"]   # agents-list and agent-chat read these at runtime

[[edge_functions]]
  path = "/library/*"
  function = "member-gate"
[[edge_functions]]
  path = "/downloads/*"
  function = "member-gate"
[[edge_functions]]
  path = "/files/*"
  function = "member-gate"

[[headers]]
  for = "/*"
  [headers.values]
    Content-Security-Policy = "default-src 'self'; img-src 'self' data:; connect-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'self'; form-action 'self'"
    Referrer-Policy = "strict-origin-when-cross-origin"
    X-Content-Type-Options = "nosniff"
    Permissions-Policy = "camera=(), microphone=(), geolocation=()"
[[headers]]
  for = "/sw.js"
  [headers.values]
    Cache-Control = "no-cache"
```

> **Correction (2026-11-29):** Netlify's custom headers "apply only to files Netlify serves from our own backing store", so a `[[headers]]` rule for `/api/*` would not reach function responses. Every function sets its own `cache-control: no-store` and security headers instead (see `knowledge/netlify-engineer/docs/netlify-headers-edge-functions-deploys.md`).

`connect-src 'self'` works because the browser only talks to our own functions; it never calls Claude or GitHub directly.

## Routes

| Path | Served by | Access |
|---|---|---|
| `/`, `/about/`, public items (`access: public`) | static | everyone |
| `/library/*`, `/downloads/*`, `/files/*`, `/content/index.json` (members part) | static behind `member-gate` edge function | members |
| `/login/` | static form → `POST /api/auth/login` | everyone |
| `/console/*` | static UI; every API call it makes requires an **admin** session | owner |
| `/api/*` | functions (`config.path`) | per function, see doc 4 |

## Member access (clients)

Static files on a CDN are public unless something checks the request first. Options, simplest first:

1. **Function-based shared password (works on Free plan; recommended start)**: `POST /api/auth/login` with the member password → compare with `MEMBER_PASSWORD_HASH` → set a signed, `HttpOnly; Secure; SameSite=Lax` cookie `sj_member` (30-day expiry). The `member-gate` edge function verifies the cookie's HMAC signature with `SESSION_SECRET` and redirects to `/login/` if it is missing. Rotate the password to cut off former clients.
2. **Netlify Password Protection** (Pro plan): one shared password for the whole site, set in the UI. Simplest to run, but it also covers public preview pages and doesn't give separate owner/member roles.
3. **Individual logins (later)**: per-client accounts with an identity provider, so access can be revoked per person and tied to payment. Bigger change; decide when the client list grows.

The service worker must not cache the login response or `/api/*` (doc 2). Members-only pages cached on a device stay readable offline on that device; that's intended.

## Storage (Netlify Blobs)

| Store | Keys | Consistency | Contents |
|---|---|---|---|
| `sessions` | `admin/<random id>` | strong | Admin session: created, expires, user-agent hash. Allows server-side logout. |
| `jobs` | `<jobId>` | strong | `{ status: queued|running|done|error, agent, attempts, events: [...], proposalId?, error? }` |
| `proposals` | `<proposalId>` | strong | `{ agent, summary, files: [{path, action, content, baseSha}], baseCommit, status: pending|approved|rejected|committed|conflict, commitSha? }` |
| `usage` | `day/<YYYY-MM-DD>` | strong | Token counts and request counts for budget limits |

Use `getStore({ name, consistency: "strong" })` for all of these: eventual consistency (up to 60 s) would make a polling client see stale job status, and could let an approval read an old proposal.

## Environment variables (Netlify UI → Functions scope only, marked as secret)

| Name | Used by | Notes |
|---|---|---|
| `ANTHROPIC_API_KEY` | agent-chat, agent-run | Never in the build scope, never in client code |
| `GITHUB_TOKEN` | proposal-approve, read-only repo tools | Fine-grained PAT, this repo only (doc 4) |
| `GITHUB_REPO` | same | `annamkbyrne/marketingapp` |
| `GITHUB_BRANCH` | same | `main` |
| `ADMIN_PASSWORD_HASH` | auth-login | scrypt hash, never the plain password |
| `MEMBER_PASSWORD_HASH` | auth-login | |
| `SESSION_SECRET` | all functions, member-gate | 32+ random bytes, for cookie HMAC |
| `INTERNAL_JOB_SECRET` | agent-job → agent-run | Authenticates the internal background call |
| `DAILY_TOKEN_BUDGET` | budget check | e.g. `2000000` |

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

The Claude API (paid, usage-based) and GitHub REST API (free for this use) are the only external APIs.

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
