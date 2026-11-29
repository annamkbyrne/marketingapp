# GitHub REST API: get and update file contents, commits, refs

Sources (read 2026-11-29; API version 2026-03-10):
- https://docs.github.com/en/rest/repos/contents
- https://docs.github.com/en/rest/git/trees
- https://docs.github.com/en/rest/git/commits
- https://docs.github.com/en/rest/git/refs
- https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens
- https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api

Headers on every call: `Authorization: Bearer $GITHUB_TOKEN`, `Accept: application/vnd.github+json`, `X-GitHub-Api-Version: 2026-03-10`.

## Get repository content
`GET /repos/{owner}/{repo}/contents/{path}?ref=main`, which needs **Contents: read**.
- Files of **1 MB or smaller** support all features. The JSON has `content` (base64), `encoding: "base64"` and `sha` (the blob SHA).
- **1 to 100 MB**: only the `raw` or `object` media types. Over 100 MB isn't supported.
- Decode with `Buffer.from(content, "base64").toString("utf8")`.

## Create or update file contents (single file)
`PUT /repos/{owner}/{repo}/contents/{path}`, which needs **Contents: write**.
- Body: `message` (required), `content` (required, **base64**), `sha` (**required when updating**: the blob SHA of the file being replaced), `branch` (defaults to the default branch), `committer` (defaults to the authenticated user).
- **"If you use this endpoint and the 'Delete a file' endpoint in parallel, the concurrent requests will conflict … You must use these endpoints serially."**
- One commit per file. For multi-file changes, use the Git Data API below.

## Atomic multi-file commit (Git Data API)
1. **Get the ref**: `GET /repos/{o}/{r}/git/ref/heads/main` returns `object.sha`, the head commit.
2. **Get the commit**: `GET /repos/{o}/{r}/git/commits/{head}` returns `tree.sha`.
3. **Create the tree**: `POST /repos/{o}/{r}/git/trees` with `{ base_tree, tree: [{ path, mode, type, content | sha }] }`.
   - `mode`: `100644` for a file, `100755` for an executable, `040000` for a subdirectory, `160000` for a submodule, `120000` for a symlink. **We only allow `100644`.**
   - `type`: `blob`, `tree` or `commit`. Setting **`sha: null` deletes the file.**
   - "If you use this endpoint to add, delete, or modify the file contents in a tree, you will need to commit the tree and then update a branch to point to the commit."
4. **Create the commit**: `POST /repos/{o}/{r}/git/commits` with `{ message, tree: <new tree sha>, parents: [<head>] }`. This makes the commit object but doesn't move any branch.
5. **Update the ref**: `PATCH /repos/{o}/{r}/git/refs/heads/main` with `{ sha: <new commit>, force: false }`.
   - `force` defaults to `false`, which allows a fast-forward only. Responses: **200 OK, 409 Conflict, 422 Validation failed**. Treat 409 or 422 as "main moved": mark the proposal `conflict` and never retry with `force: true`.

The steps that write need **Contents: write**. Don't grant **Workflows**: the pages list it as an extra permission, and it's what allows changes under `.github/workflows/`.

## Rate limits
5,000 requests per hour for a personal token. One approve uses about 5 calls, plus one per file conflict check.
