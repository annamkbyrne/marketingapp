# Integrations: Claude, GitHub and Supabase Auth modules

Owner: Kai (api-integration-expert). Sources: `knowledge/api-integration-expert/docs/` (read 2026-11-29). Modules live in `netlify/functions/_lib/`; tests in `tests/unit/lib/`. All tests mock the network.

## Environment variables (Functions scope only, secrets marked secret)

| Variable | Used by | Notes |
|---|---|---|
| `ANTHROPIC_API_KEY` | `claude.ts` (via `makeClient({apiKey})`) | Secret. Dedicated key, own workspace, spend limit. |
| `ANTHROPIC_BASE_URL` | optional | Test or local mock only. Passed as `baseURL`. |
| `GITHUB_TOKEN` | `github.ts` (`cfg.token`) | Secret. Fine-grained, one repo, Contents read/write, no Workflows. |
| `GITHUB_REPO` | `cfg.repo` | `owner/repo`. |
| `GITHUB_BRANCH` | `cfg.branch` | Normally `main`. |
| `GITHUB_API_URL` | optional | Default `https://api.github.com`. Test or local mock only. Passed as `cfg.apiUrl`. |
| `SUPABASE_URL`, `SUPABASE_ANON_KEY` | `supabase-auth.ts` | The anon key is public by design, but still read server-side only here. |

**None of the modules read `process.env`.** The caller (a function, via a shared `getConfig()` that Quinn owns) reads env and passes values in. That means the base-URL overrides (`ANTHROPIC_BASE_URL`, `GITHUB_API_URL`) are only honoured if the caller chooses to forward them, so Rook's rule on when overrides are allowed lives in one place in `getConfig()`, with no edits to these modules. Suggested rule shape: forward the overrides only when a test flag is set and the deploy context is not `production`; otherwise ignore them.

## `claude.ts`

```ts
resolveModel(value: string | undefined | null): string
makeClient({ apiKey, baseURL?, fetch?, maxRetries? }): Anthropic
toSafeError(err: unknown): { status; userMessage; requestId?; retryable }
parseProposeInput(raw: unknown): ProposeInput | null
streamChatTurn(messages, deps): Promise<{ status, convo, usage, proposalIds }>
proposeChangesTool, PROPOSE_TOOL_NAME, DEFAULT_MODEL
```

- **Model allow-list:** `opus`/`inherit`/missing/empty gives `claude-opus-5-5`; `sonnet` gives `claude-sonnet-5-5`; `haiku` gives `claude-haiku-5-5`; the three full IDs pass; anything else throws `Model not allowed`. `streamChatTurn` calls `resolveModel` itself, so a caller cannot bypass it.
- **`streamChatTurn` request:** `max_tokens` 16000, `tool_choice: {type:"auto"}` (forced choice returns 400 on Opus 5.5 and Sonnet 5.5), `output_config: {effort}` (default `medium`), one strict tool `propose_changes`, system prompt and tool both marked `cache_control: ephemeral`. Streams with `client.messages.stream(...)`, forwards `text` deltas to `deps.onText`, awaits `finalMessage()`.
- **Loop order:** record usage; append assistant content (thinking blocks included); check `refusal` (status `refused`), `max_tokens` / `model_context_window_exceeded` (`truncated`), `pause_turn` (`handoff`) before any tool runs; any other non-`tool_use` stop is `done`; otherwise run every `tool_use` and append all `tool_result`s in one user message; then if elapsed is over `deadlineMs` (default 45 000) return `handoff` with `convo` ready to resume in a background job; `maxTurns` (default 8) gives `turn_limit`.
- **Injectable propose handler:** `deps.propose(input) => {ok:true,id} | {ok:false,reason}`. The module only checks shape. The handler applies the write allow-list, sizes and counts, and saves the proposal (it must not commit). A rejection or a thrown error becomes an `is_error` tool result; thrown error text is never passed on. `deps.onProposal(id)` receives only the id.
- **Usage:** `result.usage` sums input, output, cache read and cache creation tokens over all turns, for the daily budget.
- **Errors propagate** from `streamChatTurn` as SDK typed errors. Map them with `toSafeError`. The SDK retries 408/409/429/5xx twice; there is no second retry layer. Errors inside an open stream are not retried by the SDK: show the user a retry.

### Claude error mapping (`toSafeError`)

| SDK error | Function status | Retryable | Message to owner |
|---|---|---|---|
| `RateLimitError` (429) | 429 | yes | busy or limit reached |
| `AuthenticationError` (401) | 502 | no | check `ANTHROPIC_API_KEY` |
| `PermissionDeniedError` (403) | 502 | no | check the workspace |
| `BadRequestError` (400, also spend limit) | 502 | no | invalid request or limit |
| `APIError` 413 | 413 | no | conversation too long |
| `APIError` 529 | 502 | yes | overloaded |
| `InternalServerError` (5xx) | 502 | yes | service problem |
| `APIConnectionError` (incl. timeout) | 504 | yes | couldn't reach |
| anything else | 500 | no | generic |

`requestId` (the `req_...` id) is returned for logging. The key and raw API text are never included.

## `github.ts`

```ts
type GitHubCfg = { repo, branch, token, apiUrl?, fetchFn?, sleep? }
getHeadSha(cfg): Promise<string>
listFiles(cfg, prefix?): Promise<string[]>
readFile(cfg, path, ref?): Promise<{ text, sha }>
approveAndCommit(proposal, cfg, { validate, save }): Promise<Proposal>
toSafeGitHubError(err), GitHubError { status, requestId }
```

- Every call sends `Authorization: Bearer`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2026-03-10`.
- **Reads:** `readFile` refuses `.env*`, `*.pem`, `*.key`, traversal (`..`, `.`, empty segments, leading `/`, backslash) and files over 200 KB, before or without sending content on. `listFiles` hides denied paths.
- **`approveAndCommit` sequence:** not `pending` throws 409 (double click); `opts.validate(files)` must pass (else 422); path safety; update/delete without `baseSha` throws 422; save `committing`; `GET ref` then `GET commit`; conflict check per file (current blob sha must equal `baseSha`, `null` meaning the file must not exist); `POST /git/trees` (mode `100644` only, delete is `sha: null`); `POST /git/commits` with `parents:[head]`; `PATCH ref` with `force:false`; save `committed` with `commitSha`.
- **`validate` is required** so no caller can forget to re-check the stored proposal against `allowlist.ts`. The module's own path check is defense in depth and does not know the allow-list: for example `.github/workflows/x.yml` has no traversal and passes the module check, so the allow-list (and the token lacking Workflows) must refuse it.
- **Conflicts:** a mismatched blob sha, or 409/422 from any step, saves `conflict` and returns the proposal. There is never a retry with `force: true`. Other failures reset the proposal to `pending` and rethrow so the owner can retry.
- **Retries:** GET requests retry on 5xx twice with 250 ms then 500 ms backoff. POST and PATCH never retry. 409/422 never retry.

### GitHub error mapping (`toSafeGitHubError`)

| GitHub status | Function status | Retryable |
|---|---|---|
| 401 | 502 (check `GITHUB_TOKEN`) | no |
| 403 | 502 (refused or rate limit) | no |
| 429 | 502 | yes |
| 404 | 404 | no |
| 409 | 409 | no |
| 413 | 413 | no |
| 422 | 422 | no |
| 5xx | 502 | yes |
| non-GitHub error | 500 generic | no |

`requestId` is the `x-github-request-id`.

## `supabase-auth.ts`

```ts
requireSuperAdmin(req: Request, { supabaseUrl, anonKey, createClientFn? }): Promise<
  { ok: true; user: { id; email?; role: "super_admin" } } | { ok: false; status: 401 | 403; reason: string }>
extractBearer(req): string | null
```

- Reads `Authorization: Bearer <token>` (case-insensitive scheme, token at most 8 192 chars). Missing or malformed gives 401 before any Supabase call.
- Creates the client with `{ auth: { persistSession: false, autoRefreshToken: false } }`, calls `auth.getUser(token)`.
- Error or no user gives 401. A user whose **`app_metadata.role`** is not `super_admin` gives 403. `user_metadata` is never read (users can edit it). A throw from `createClient` or `getUser` gives 401 (fail closed, no detail returned). Reasons are safe to show; the token is never logged or returned.
- `createClientFn` is injectable for tests.

## What I could not verify (no network or shell in this session)

1. **Nothing was executed.** I had no Bash, so none of the tests have been run and no TypeScript compile was done. Quinn or Tess should run `npx vitest run tests/unit/lib` and `tsc --noEmit` first. Likely friction points are listed below.
2. **SDK typings at the pinned version.** `output_config` is passed through an untyped spread because I could not check whether 1.14.0 types it. `cache_control` on `Tool` and on system text blocks, `strict` on `Tool`, `stop_reason` values `refusal`, `pause_turn` and `model_context_window_exceeded`, and `Anthropic.PermissionDeniedError` / `APIError.requestID` are assumed from the knowledge notes and the passing examples (`resolveModel`, `toSafeError`, `makeClient` patterns ran in `knowledge/`). If the compiler objects, widen the type at that line rather than removing the feature.
3. **`stream(params, { signal })`** second-argument request options is the SDK's documented shape as I remember it, not re-fetched.
4. **supabase-js `auth.getUser(jwt)` behaviour (assumption).** I assume it calls the Auth server `GET /auth/v1/user` with the JWT, returns `{ data: { user }, error }` and does not throw for an invalid token, and that `user.app_metadata` is the server-controlled field. The module also handles a thrown error. I did not read the current supabase-js docs; confirm against https://supabase.com/docs/reference/javascript/auth-getuser. It also relies on `app_metadata.role = "super_admin"` being set by the owner through the Supabase dashboard or service role, which is outside this repo.
5. **GitHub specifics not re-checked today** beyond the dated notes: `PATCH` ref 409/422 semantics, and whether `GET /contents` with `ref=<commit sha>` works for the conflict check (documented as accepting any commit, branch or tag name).
6. **Spend-cap 429 vs 400:** the notes say a spend-limit hit can come back as 400 or as 429 with `enforced_spend_limit_reached`. `toSafeError` does not distinguish them; both give a generic limit message.
7. **Server-side fallbacks** (beta `server-side-fallback-2026-07-01`) are not used. Add later if wanted.

## Notes for callers (Quinn)

- Build config once: read env, forward `ANTHROPIC_BASE_URL` / `GITHUB_API_URL` only per Rook's rule.
- `approveAndCommit` needs `validate` (use `checkProposal` from `_lib/allowlist.ts`) and `save` (Blobs).
- For handoff, store `result.convo` and resume `streamChatTurn(convo, ...)` in the background function with a longer `deadlineMs`.
