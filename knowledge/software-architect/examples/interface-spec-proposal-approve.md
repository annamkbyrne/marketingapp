# Interface spec: `POST /api/proposals/:id/approve`

**Owner:** agent-console-engineer · **Reviewers:** security-expert (required), software-architect
**Governing doc:** docs/04 §4.4 · **Reference implementation:** `knowledge/agent-console-engineer/examples/approve-commit.mts`

## Request
| Part | Value |
|---|---|
| Method / path | `POST /api/proposals/{id}/approve`, where `id` matches `^p_[A-Za-z0-9_-]{8,64}$` |
| Cookie | `__Host-sj_admin` (a valid admin session) |
| Headers | `Origin` must be the site URL. `x-csrf-token` must equal HMAC(SESSION_SECRET, `csrf:<sessionId>`). If `Sec-Fetch-Site` is present, it must be `same-origin` |
| Body | **empty**. The file contents come only from the stored proposal |

## Behavior (in order; stop at the first failure)
1. Auth and CSRF checks → 401 or 403.
2. Load `proposals/{id}` (strong consistency) → 404 if missing.
3. `status` must be `pending` → otherwise **409**. Set `status` to `committing`.
4. Re-run the allow-list and limits on every file → 422 on failure. No GitHub calls are made in this case.
5. GitHub sequence: get ref, get commit, check each file's `baseSha`, create tree (`mode 100644` only), create commit (`parents: [head]`), update ref with `force: false`.
6. A file conflict, or a ref update returning 409 or 422, sets `status: conflict` and returns 200 with that status. Any other GitHub error resets `status: pending` and returns 502.
7. On success: `status: committed`, `commitSha` saved, response 200.

## Response
```json
{ "status": "committed", "commitSha": "c1a2…", "commitUrl": "https://github.com/annamkbyrne/marketingapp/commit/c1a2…" }
```
or `{ "status": "conflict" }`. The headers always include `cache-control: no-store` and `content-type: application/json`.

## Non-functional
- Uses about 5 + N GitHub calls, where N is the number of updated or deleted files. Well inside the 60 s limit and 5,000 requests per hour.
- Logs: proposal id, agent, file count, commit SHA, `x-github-request-id`. Never the token or file contents.
- Tests: the five cases in `approve-commit.test.mts`, plus the auth and CSRF cases in docs/05.
