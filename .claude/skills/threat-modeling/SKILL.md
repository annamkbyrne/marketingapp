---
name: threat-modeling
description: "Identify how the app could be abused and choose controls; review diffs for security risk. Use when designing a feature that touches auth, functions, data, or agent writes."
user-invocable: false
metadata:
  roster-id: S20
  used-by: "software-architect, security-expert, netlify-engineer, release-manager"
---
# Threat modeling and secure review

1. Draw the data flow: browser → function → Claude/GitHub/Blobs; mark trust boundaries.
2. For each element ask STRIDE: Spoofing, Tampering, Repudiation, Information disclosure, Denial of service, Elevation of privilege.
3. Record threat, impact, likelihood, control, owner in the threat model (`docs/04` §4.4 table).
4. Key controls here: password gate + rate limit; Functions-only secrets; write allow-list checked at propose and approve; proposal-id-only approve; SameSite/Origin/CSRF; CSP; fine-grained token; budgets.
5. In reviews, look for: secrets in output, unchecked input, auth checks after side effects, allow-list bypasses, caching of private responses, new external hosts in CSP.
6. Any change to `_lib/allowlist.ts`, `_lib/session.ts`, CSP or token scope needs explicit security sign-off.
