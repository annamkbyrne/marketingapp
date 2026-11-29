---
name: auth-and-sessions
description: "Implement the owner password gate and member gate with hashed passwords, signed cookies and server-side sessions. Use when touching login, logout, cookies or access checks."
user-invocable: false
metadata:
  roster-id: S16
  used-by: "software-architect, security-expert, agent-console-engineer, netlify-engineer"
---
# Authentication and sessions

- Passwords: compare `scrypt(password, salt)` with the stored hash using `crypto.timingSafeEqual`; same generic error for every failure; rate-limit the login function (5/min per IP).
- Admin cookie: `__Host-sj_admin=<id>.<hmac>; HttpOnly; Secure; SameSite=Strict; Path=/; Max-Age=28800`; session record in Blobs (strong) so logout revokes it.
- Member cookie: separate `sj_member`, `SameSite=Lax`, 30 days, HMAC with `SESSION_SECRET`; checked by the `member-gate` edge function. A member cookie never grants console access.
- State-changing requests: require `Origin` = site URL and an `x-csrf-token` matching the session.
- Accessible auth (WCAG 3.3.8): allow paste and password managers (`autocomplete="current-password"`); no CAPTCHA.
- Rotate `MEMBER_PASSWORD_HASH` to cut off former clients; rotate `SESSION_SECRET` to log everyone out.
