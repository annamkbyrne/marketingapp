# 0002. Supabase Auth for Agent Console sign-in
Date: 2026-11-29   Status: accepted (owner decision, recorded by Arlo)

## Context
The Agent Console at `/agents/` spends the owner's Claude credit and can commit to `main` after an Approve click, so only the owner may use it. docs/04 §4.4 first proposed a hand-rolled gate: one password compared against `ADMIN_PASSWORD_HASH`, an HMAC-signed `__Host-sj_admin` cookie, session records in Blobs and a CSRF token. That is our own crypto to get right and maintain, with no password reset, no Google sign-in and no MFA path. The owner asked for email + password and "Continue with Google", and approved using Supabase Auth for it. ADR 0001 says "no other servers"; this ADR records the exception and its limits.

## Decision
The console signs in with **Supabase Auth only** (no Supabase database, storage or edge functions). The browser loads `@supabase/supabase-js`, gets `supabaseUrl` and `supabaseAnonKey` at runtime from `GET /api/config` (both public by design), and signs in with email + password or Google OAuth (PKCE flow, redirect back to `/agents/`). Every console call to our Functions sends `Authorization: Bearer <supabase access token>`. Each console function verifies it server-side with `supabase.auth.getUser(token)` (which asks the Supabase Auth server, so a deleted or banned user fails at once) and requires `user.app_metadata.role === "super_admin"`. It never trusts `user_metadata`, because users can edit their own `user_metadata`; `app_metadata` can only be set by the project owner (dashboard or SQL). A missing or invalid token gets **401**; valid user without the role → **403**. State-changing POSTs also require `Origin` to equal the request's own origin. We never use or store `SUPABASE_SERVICE_ROLE_KEY`. The exact interface is in `docs/design/api.md`.

## Consequences
- **Good:**
  - No password hashing, cookie signing, session store or CSRF token in our code. `_lib/session.ts` is replaced by a small `_lib/auth.ts`.
  - Password reset, Google sign-in, and later MFA come from Supabase.
  - A bearer header is never sent automatically by the browser, so classic CSRF does not apply. The Origin check stays as defence in depth.
  - Role removal and user deletion take effect on the next request, because `getUser` is a live check.
- **Bad:**
  - **An owner-approved exception to "no other services".** The console now depends on a third-party auth service. If Supabase is down, the console is unavailable (the public site is not affected; it never calls Supabase).
  - Each console request makes one extra network call to Supabase (`GET /auth/v1/user`), adding some latency.
  - supabase-js keeps the session in `localStorage`, so an XSS on our origin could steal it. Controls: CSP `script-src 'self'`, no third-party scripts, short access-token lifetime, the Approve click and the write allow-list.
  - CSP must add the Supabase project origin to `connect-src`. That origin has to be written into `netlify.toml`, even though the browser learns the URL at runtime.
  - The anon key also opens the project's Data API (PostgREST). Since we use no tables, the project must have no tables in exposed schemas (or RLS on every table), and the Data API should be turned off if the dashboard allows it.
  - On the free tier, Supabase may pause a project after a period of inactivity. Not verified here; see follow-ups.
- **Follow-ups:**
  - Owner setup (Penn writes the guide): create the project; turn off public sign-ups; add Google as a provider; set Site URL and Redirect URLs to `https://<site>/agents/` (decide whether Deploy Preview URLs are allowed); set `app_metadata.role = "super_admin"` on the owner's user only.
  - netlify-engineer: CSP `connect-src 'self' https://<project-ref>.supabase.co`; `SUPABASE_URL` and `SUPABASE_ANON_KEY` env vars (Functions scope; not secret).
  - security-expert: sign off on `_lib/auth.ts`, the CSP change, token storage and the redirect-URL list.
  - Re-check Supabase docs for `getUser`, `app_metadata` write rules, free-tier pausing and Data API toggles before build, and add a note to the knowledge folder.
  - Member logins (deferred, ADR 0003) may reuse this provider; that needs its own ADR.

## Alternatives considered
- **Hand-rolled password gate (docs/04 original):** works on the free plan with no extra service, but means our own crypto and sessions, and no Google sign-in or reset. Owner chose Supabase.
- **Netlify Identity:** would keep everything on Netlify, but Netlify has deprecated it for new projects (from memory; not re-checked here).
- **Netlify Password Protection:** Pro plan only, protects the whole site with one shared password, and gives Functions no identity to check.
- **Auth0 / Clerk:** also third-party services, with more setup and paid tiers sooner; no advantage over Supabase for one user.
- **Verify the Supabase JWT locally (JWKS or JWT secret) instead of `getUser`:** faster, but stale on role removal or sign-out until the token expires, and the JWT secret would be one more secret. Revisit only if latency becomes a problem.
