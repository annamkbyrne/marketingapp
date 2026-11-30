# Local development

Owner: netlify-engineer (Nico). Run The Solo Journal on your machine with fake Claude, GitHub and Supabase. No network, no real keys, no cost.

## Run it

1. `npm install`
2. `npm run dev:local`. It builds the site (`npm run build`), starts the mock services on port 9999, then the local server on port 8888.
3. Open http://localhost:8888.
4. Sign in to the console with `owner@example.com` / `correct-horse-battery-staple` (owner) or `member@example.com` (same password, no console access).

Flags and variables:
- `npm run dev:local -- --no-build` serves the last `dist/` without rebuilding.
- `PORT` (default 8888) and `MOCK_PORT` (default 9999) change the ports, for example `PORT=8898 MOCK_PORT=9998 npm run dev:local`. `dev:local`, `npm run serve:local`, `npm run mocks` and `startMockServices()` all read them, and `dev:local` rebuilds every URL in the table below from them (`SUPABASE_URL` and the JWT issuer follow `PORT`). The e2e tests use the same two variables, so they can run beside a normal `dev:local`.
- `npm run mocks` and `npm run serve:local` start each half alone.
- Restart after you change a function: functions are bundled once at startup.
- `npm run dev` (Astro dev server) still works for pure front-end work. It has no functions.

## What the local server does (`scripts/local-server.mjs`)

- Serves `dist/`: `/x` resolves to `x`, `x/index.html` or `x.html`; unknown paths get `dist/404.html` with status 404. Static files get the `[[headers]]` from `netlify.toml` (CSP, cache rules, `application/manifest+json`). Functions do not get those headers, as on Netlify.
- Loads every top-level `netlify/functions/*.mts` (also `.ts`, `.mjs`, `.js`; `_lib/` and `*.test.*` are skipped), matches `config.path` (`:param` and `*` supported) and `config.method`, then calls `handler(request, context)`. The context has `params`, `site.url`, `requestId`, `ip`, `deploy.context`, `waitUntil` and `cookies` stubs. `/.netlify/functions/<name>` works too.
- Background functions are deferred (ADR 0003 and 0004), so there is none to run locally. A long chat continues with **Keep going** in the same chat. (The local server would still run a function named `*-background` or with `config.background: true` detached, but the app has none.)
- Responses are written as they arrive, so SSE streams. Closing the browser tab aborts `request.signal`.
- `globalThis.Netlify.env` exists for code that uses `Netlify.env.get`.
- Not emulated: `rateLimit`, scheduled functions, the 60 s limit, deploy contexts. Test those on a Deploy Preview.
- Logs one line per request (`METHOD /path status ms`). No query string, headers or bodies.
- Env: real `process.env` first, then an optional `.env.local` in the repo root (git-ignored; never commit it). `dev:local` forces the mock values below, so a real key in `.env.local` is never sent to a fake or the other way round.

### TypeScript decision: esbuild, not `--experimental-strip-types`

Node 22 can strip types, but it needs `.ts` extensions on every relative import and rejects enums and parameter properties. Netlify itself bundles with esbuild (`node_bundler = "esbuild"`), so the local server does the same: each function is bundled with `esbuild` (`packages: "external"`, so npm packages load from `node_modules`) into `.netlify-local/functions/` (git-ignored). Tested with Kai's `_lib/*.ts` (extensionless and `.ts` imports both fine). `esbuild` and `smol-toml` are pinned devDependencies.

## Environment the functions see under `dev:local`

| Variable | Value |
|---|---|
| `ANTHROPIC_API_KEY` | `test-key` |
| `ANTHROPIC_BASE_URL` | `http://localhost:9999/anthropic` |
| `GITHUB_API_URL` | `http://localhost:9999/github` |
| `GITHUB_TOKEN`, `GITHUB_REPO`, `GITHUB_BRANCH` | `test-token`, `annamkbyrne/marketingapp`, `main` |
| `SUPABASE_URL` | `http://localhost:8888/supabase` (forwarded to the mock) |
| `SUPABASE_ANON_KEY` | `test-anon-key` |
| `ALLOW_TEST_OVERRIDES` | `1` (placeholder name: `getConfig()` must forward the base-URL overrides only when this is set and `CONTEXT` is not `production`; rename here if Rook picks another flag) |
| `CONTEXT` | `dev` |

Why `SUPABASE_URL` points at port 8888: the browser's supabase-js calls it too, and the CSP only allows `connect-src 'self'` plus `https://*.supabase.co`. The local server forwards `/supabase/*` to the mock (`LOCAL_PROXY`), so the CSP stays exactly as in production.

## Netlify Blobs shim contract (for Quinn)

The local server sets `globalThis.__SOLO_BLOBS__ = new Map()` before it imports any function. Quinn's `netlify/functions/_lib/blobs.ts` is the only file that touches `@netlify/blobs`:

- If `globalThis.__SOLO_BLOBS__` is a `Map`, return an in-memory store. Key the Map by `` `${storeName}/${key}` `` and keep values as string (JSON) plus metadata. Implement the subset the app uses (`get(key, {type: "json"|"text"})`, `set`, `setJSON`, `delete`, `list({prefix})`, `getWithMetadata`), with the same return shapes as `@netlify/blobs` (`null` for a missing key; `list` returns `{ blobs: [{ key }] }`).
- Otherwise call `getStore({ name, consistency: "strong" })` from `@netlify/blobs`.
- Never import `@netlify/blobs` anywhere else. The Map lives for the process; restarting the local server clears it.
- The same Map works in unit tests: set `globalThis.__SOLO_BLOBS__ = new Map()` in the test setup.

## Mock services (`scripts/mock-services.mjs`)

One server, one port (9999), path prefixes. All state is in memory. `startMockServices({ port, seedDirs, streamDelayMs, quiet })` is exported so e2e tests can start their own copy.

### `/anthropic`: fake Claude Messages API
- `POST /anthropic/v1/messages` needs `x-api-key` or `Authorization: Bearer` (the pinned SDK 1.14 sends Bearer). `stream: true` returns SSE in the documented order: `message_start`, `content_block_start`, `content_block_delta` (`text_delta` or `input_json_delta`), `content_block_stop`, `message_delta`, `message_stop`. Without `stream` it returns one JSON message.
- Normal message: replies `Mock reply from <model id>: you said "<text>".` word by word (25 ms apart).
- Last user message contains "propose" (any case): a short text block, then a `propose_changes` tool_use that updates `content/blog/one-next-step-per-page.md`. It replaces one body line (`One message. One next step.` becomes `One message. One next step. Name the day you want it done.`), so the diff shows one removed and one added line. Front matter is untouched, so the file stays valid against the content schema. If that line is missing, it appends an HTML comment instead. `stop_reason: tool_use`.
- Last user message holds a `tool_result` (the follow-up turn): final text, `end_turn`.
- Only `propose_changes` is ever called. `list_files` and `read_file` are not simulated.

### `/github`: fake GitHub REST
Seeded at start from the real `content/` files in your working tree (one commit, branch `main` only). Needs any `Authorization: Bearer`. Blob shas match `git hash-object`; tree and commit shas are synthetic.
- `GET /repos/{o}/{r}/git/ref/heads/main`, `GET .../git/commits/:sha`, `GET .../git/trees/:sha-or-branch?recursive=1` (always recursive, includes `tree` entries for directories), `GET .../contents/:path?ref=` (base64 wrapped at 60 characters, as GitHub does; directories return an array; 404 when missing).
- `POST .../git/trees` (with `base_tree`; `sha: null` deletes), `POST .../git/commits`, `PATCH .../git/refs/heads/main`. A ref update that is not a fast-forward returns 422 `Update is not a fast forward` (unless `force: true`), like GitHub.
- Test helpers: `GET /__mock/github/commits` lists commits made through the API (`sha`, `parents`, `message`, `files` with added/modified/removed, `onMain`); `POST /__mock/reset` restores the seed.
- Not simulated: other branches, rate limits, `contents` writes, files outside `content/`. Pass `seedDirs` to seed more.

### `/supabase`: fake Supabase Auth (GoTrue)
Response shapes are what `@supabase/supabase-js` 2.x expects. Checked by running the installed client (`signInWithPassword`, `refreshSession`) and Kai's `requireSuperAdmin` against the mock. Not checked in a real browser.
- `GET /supabase/auth/v1/user`: a valid mock access token for the owner returns a flat user object with `app_metadata.role = "super_admin"`; the member's token returns the same shape without a role; anything else returns 401 `{ code, error_code: "bad_jwt", msg }`.
- `POST /supabase/auth/v1/token?grant_type=password` with `owner@example.com` / `correct-horse-battery-staple` returns a session whose `access_token` is a JWT (HS256 with a local fake secret, 1 hour, `iss` = `<SUPABASE_URL>/auth/v1`); `member@example.com` with the same password gets a member JWT; anything else returns 400 `invalid_credentials`.
- The literal strings `test-super-admin` and `test-member` are still accepted as bearer tokens, for curl and unit tests.
- `grant_type=refresh_token` (token `refresh-test-super-admin` or `refresh-test-member`) returns a fresh session. `POST /auth/v1/logout` returns 204.
- Because the token is a real JWT shape, code that decodes it in the browser (for example `getClaims`) works against the mock. The signature is checked only by the mock, with its fake secret.
- The `apikey` header is not checked.

CORS is open on the mock port so e2e tests may call it directly.

## For Tess (e2e)

Start the mocks with `startMockServices({ port: 0 })` or `npm run mocks`, and the local server with the env table above (see `scripts/dev-local.mjs` for the exact set). Use `POST /__mock/reset` between tests and `GET /__mock/github/commits` to assert that an Approve made exactly one commit.
