---
name: security-testing
description: "Test the security controls: allow-list bypasses, auth, CSRF, internal secrets and secret leaks. Use when changing functions, auth or the allow-list, and before releases."
user-invocable: false
metadata:
  roster-id: S30
  used-by: "security-expert, qa-engineer"
---
# Security testing

Required cases (`docs/05`):
- Allow-list rejects `../x`, absolute paths, backslashes, `netlify/…`, `.github/…`, `.claude/…`, `package.json`, oversize files, >20 files, symlink mode, non-UTF-8.
- Approve uses the stored proposal, ignores body content; second approve → 409; moved `main` → conflict, no commit.
- Console endpoints: 401 without admin cookie; 403 wrong Origin or missing CSRF; 401 with member cookie.
- `agent-run` rejects calls without `x-internal-secret`.
- Disallowed model in an agent file → rejected.
- Budget exceeded → 429.
- `dist/` contains no `sk-ant-`, `github_pat_` or secret env var names.
- Response headers include CSP, `nosniff`, `frame-ancestors 'none'`; `/api/*` is `no-store`.
