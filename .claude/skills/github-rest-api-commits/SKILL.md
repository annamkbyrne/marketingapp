---
name: github-rest-api-commits
description: "Read repository files and make atomic, conflict-safe commits with the GitHub REST API and a fine-grained token. Use when writing list/read tools or the approve-and-commit path."
user-invocable: false
metadata:
  roster-id: S18
  used-by: "api-integration-expert, security-expert, agent-console-engineer"
---
# GitHub REST API commits

Source: https://docs.github.com/en/rest (API version 2026-03-10; re-check before relying on details).

## Read
- Tree: `GET /repos/{o}/{r}/git/trees/{sha}?recursive=1`. File: `GET /repos/{o}/{r}/contents/{path}?ref=main` (≤1 MB fully supported; 1-100 MB raw only).

## Atomic multi-file commit
1. `GET /git/ref/heads/main` → head SHA; `GET /git/commits/{sha}` → tree SHA.
2. Conflict check: each updated/deleted file's current blob SHA must equal the proposal's `baseSha`.
3. `POST /git/trees` `{ base_tree, tree: [{ path, mode: "100644", type: "blob", content }] }` (`sha: null` deletes).
4. `POST /git/commits` `{ message, tree, parents: [head] }`.
5. `PATCH /git/refs/heads/main` `{ sha, force: false }`; failure means `main` moved → mark conflict.

## Single file
`PUT /contents/{path}` with `message`, base64 `content`, `sha` when updating. Don't run in parallel with the delete endpoint (GitHub: concurrent requests conflict).

## Token and limits
Fine-grained PAT, this repo only, Contents read/write (Metadata read added automatically); no Workflows. 5,000 requests/hour.
