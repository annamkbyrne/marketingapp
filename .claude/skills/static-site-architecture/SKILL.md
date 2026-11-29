---
name: static-site-architecture
description: "Design static-first sites: what is static, what must be a function, CDN caching and headers. Use when deciding where a feature lives or how a route is served."
user-invocable: false
metadata:
  roster-id: S11
  used-by: "software-architect, mobile-pwa-expert, netlify-engineer, frontend-engineer"
---
# Static site architecture

- **Rule**: if it doesn't need a secret or a write, it's static. Functions only for login, agent chat/jobs, proposals and approve/commit (`docs/03`).
- Output is plain files in `dist/`; content becomes pages plus `/content/index.json`; search index by Pagefind.
- Gated content is protected by the `member-gate` edge function checking a signed cookie; CDN files are otherwise public.
- Caching: HTML short or revalidated; hashed assets long-lived immutable; `/sw.js` `no-cache`; `/api/*` `no-store`.
- Security headers in `netlify.toml`: CSP with `connect-src 'self'`, `frame-ancestors 'none'`, `nosniff`, referrer policy.
- No other servers, databases or paid content APIs. Netlify Blobs is the only server-side store.
