---
name: auth-and-sessions
description: "Implement owner sign-in with Supabase Auth (email + password, Google) and the function-side check: bearer token, getUser, app_metadata.role super_admin, Origin check on POSTs. Use when touching sign-in, sign-out, tokens or access checks."
user-invocable: false
metadata:
  roster-id: S16
  used-by: "software-architect, security-expert, agent-console-engineer, netlify-engineer"
---
# Authentication and sessions

Decision: ADR 0002 and ADR 0003. Details: `docs/04-agent-console.md` §4.4, `docs/security/console-threat-model.md`, `docs/design/api.md`.

- Sign-in happens in the browser with Supabase Auth only (email + password, "Continue with Google", PKCE, redirect back to `/agents/`). The page gets `supabaseUrl` and `supabaseAnonKey` from `GET /api/config`; both are public by design. No Supabase database, storage or edge functions, and no service role key anywhere.
- Every console call sends `Authorization: Bearer <access token>`. The token is accepted only from that header, never from a URL or cookie.
- Each console function starts with `requireSuperAdmin(req)` in `_lib/auth.ts`: shape-check the token, then `supabase.auth.getUser(token)` on the server (5 s timeout), then require `user.app_metadata.role === "super_admin"`. Missing or invalid token: 401. Valid user without the role: 403. Supabase unreachable: 503, fail closed.
- Read the role only from `app_metadata` in the `getUser` result, because users can edit their own `user_metadata` and the JWT's top-level `role` is the Postgres role.
- POSTs also require `Origin` equal to the request's own origin (and `Sec-Fetch-Site` `same-origin` when sent), checked before auth. No side effect (Claude call, Blobs write, GitHub call) happens before auth and role pass.
- There is no member gate, cookie, CSRF token, `SESSION_SECRET` or password hash in v1. The library is public. Never move the token into a cookie without redesigning CSRF.
- Sign-in rate limits and password reset belong to Supabase. Sign-out calls `supabase.auth.signOut()`.
- Accessible auth (WCAG 3.3.8): allow paste and password managers (`autocomplete="email"`, `autocomplete="current-password"`); no CAPTCHA.
- Never log the `Authorization` header or any token. To cut off a user, remove the role or delete the user in Supabase; it takes effect on the next request.
