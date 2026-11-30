---
name: secrets-and-least-privilege
description: "Keep secrets server-side and grant every key, token and agent the minimum access. Use when adding an env var, token, permission or tool."
user-invocable: false
metadata:
  roster-id: S19
  used-by: "api-integration-expert, security-expert, agent-console-engineer"
---
# Secrets and least privilege

- Secrets live only in Netlify env vars with **Functions** scope, marked secret: `ANTHROPIC_API_KEY` and `GITHUB_TOKEN`. `SUPABASE_URL` and `SUPABASE_ANON_KEY` are public by design (served to the browser by `/api/config`) but also stay Functions-scoped. No Supabase service role key anywhere. Never Builds scope (build runs repo code agents can propose).
- Never in client code, `netlify.toml`, commits, logs, error messages or chat.
- GitHub token: fine-grained, one repo, Contents only, 90-day expiry, no Workflows.
- Anthropic: dedicated key in its own workspace with a spend limit.
- Agents: only the tools their job needs; reviewers read-only.
- Scan `dist/` for `sk-ant-`, `github_pat_` and env var names in CI.
- If a secret leaks: revoke, rotate, redeploy, then find how it leaked.
