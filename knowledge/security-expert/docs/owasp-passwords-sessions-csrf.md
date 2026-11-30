# OWASP: password storage, sessions, CSRF

> HISTORICAL: the shipped app uses Supabase Auth (ADR 0002/0003); kept as a reference for the pattern, not for this app.

Sources (read 2026-11-29):
- https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html
- https://cheatsheetseries.owasp.org/cheatsheets/Session_Management_Cheat_Sheet.html
- https://cheatsheetseries.owasp.org/cheatsheets/Cross-Site_Request_Forgery_Prevention_Cheat_Sheet.html

## Password storage
- **Argon2id** minimum configs, for example m=19456 (19 MiB), t=2, p=1, or m=47104 (46 MiB), t=1, p=1.
- **scrypt** minimums, for example N=2^17 (128 MiB), r=8, p=1, or **N=2^16 (64 MiB), r=8, p=2**, or N=2^15 (32 MiB), r=8, p=3.
- **bcrypt**: work factor at least 10, and passwords limited to 72 bytes.
- **PBKDF2-HMAC-SHA256: 600,000 iterations.**
- "A unique salt must be added to each password." An optional **pepper** is "stored separately from the password database (e.g., in secrets vaults)".

**Our choice:** Node's built-in `crypto.scrypt` with N=2^15, r=8, p=3 (32 MiB), which fits a function's memory, a 16-byte random salt per hash, and `crypto.timingSafeEqual` to compare. The hash is stored as `scrypt$N$r$p$salt_b64$hash_b64` in `ADMIN_PASSWORD_HASH`. There's a worked example in `examples/`.

## Sessions
- "Session identifiers must have at least **64 bits of entropy**." We use 32 random bytes (256 bits).
- Use the `__Host-` prefix: "the cookie must be set with Secure, must not have a Domain attribute, and must use Path=/." Example: `Set-Cookie: __Host-SessionID=<value>; Secure; HttpOnly; SameSite=Strict; Path=/`.
- "Do not store authentication tokens, session IDs … or any credential in localStorage or sessionStorage."
- "The session ID must be renewed or regenerated … after any privilege level change", which is mandatory at login to prevent session fixation. "Web applications should never accept a session ID they have never generated."
- Timeouts: "Common idle timeouts ranges are 2-5 minutes for high-value applications and 15-30 minutes for low risk applications." Absolute timeout of "between 4 and 8 hours" for a full-day app. Enforce both server-side.
- Logout: invalidate "on both sides, client and server. The latter is the most relevant and mandatory." Provide "a visible and easily accessible logout … button".

**Our choice:** admin session absolute timeout of 8 h and idle timeout of 30 min, tracked in the Blobs session record. A new id at every login. Logout deletes the record.

## CSRF
- "**Cross-Site Scripting (XSS) can defeat all CSRF mitigation techniques!**" CSP and output escaping come first.
- The synchronizer token pattern is "one of the most popular and recommended". The server compares the token in the request with the one stored in the session, and rejects the request if it's missing or doesn't match.
- **Signed Double-Submit Cookie (RECOMMENDED)**: "explicitly ties tokens to the user's authenticated session … use HMAC with a server-side secret key."
- SameSite "should be treated as a defense-in-depth layer and combined with a CSRF token … rather than relied on alone."
- Use Fetch Metadata (`Sec-Fetch-Site`) and verify `Origin` to block cross-site state-changing requests. "If an API-driven site can't use `<form>` tags, consider using custom request headers."

**Our choice:** `SameSite=Strict`, an `Origin` check, a check that `Sec-Fetch-Site` is `same-origin` when present, and an `x-csrf-token` header equal to `HMAC(SESSION_SECRET, sessionId)`. That last one is the signed, session-bound token.
