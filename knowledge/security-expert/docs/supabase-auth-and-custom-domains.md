# Supabase Auth and custom domains

Source (read 2026-11-30): https://supabase.com/docs/guides/platform/custom-domains (the page is marked "Updated Nov 25, 2026").

## What the docs say
- A custom domain serves the project's API "at a domain you own, such as `api.example.com`, alongside `<project-ref>.supabase.co`."
- The project domain stays active: "You do not need to change the Supabase URL in your applications immediately. You can use it interchangeably with the custom domain." It "continues to work and serve requests."
- "Supabase Auth will use the custom domain immediately once activated. OAuth flows will advertise the custom domain as a callback URL."
- OAuth providers: add the custom-domain callback URL "in addition to the Supabase project URL", so both are registered. Example: `https://abcdefghijklmnopqrst.supabase.co/auth/v1/callback` and `https://api.example.com/auth/v1/callback`.
- MCP servers that use Supabase Auth need `authorizationServer` set explicitly to the project Auth issuer, not the custom domain.
- Custom domains are a paid add-on on a paid plan, must be a subdomain, one per project, and CNAME only.

## What it means for us
| Question | Answer | Confidence |
|---|---|---|
| Does the project URL keep working after a custom domain is added? | Yes. | Stated |
| Which Google redirect URIs do we register? | Both the project-ref callback and the custom-domain callback. | Stated |
| What is the token `iss` claim? | Probably the project issuer, `https://<ref>.supabase.co/auth/v1`. | Inferred only: the page never says it outright. The MCP note ("the project Auth issuer, not the custom domain") implies it. |

## Our decision (set by the orchestrator, 2026-11-30)
- `SUPABASE_URL` is always the project URL. `SUPABASE_CUSTOM_DOMAIN` is optional.
- The browser client may use the custom domain, so the CSP `connect-src` lists both hosts.
- The token pre-check accepts an issuer equal to `${SUPABASE_URL}/auth/v1` or `${SUPABASE_CUSTOM_DOMAIN}/auth/v1`, so either issuer passes.
- Do not recommend setting `SUPABASE_URL` to the custom domain.

## Check before relying on it
The issuer is inferred, not documented. On the Netlify Deploy Preview, sign in once and decode a real token's `iss` (header and payload only; never log or paste the token itself). Record the value here and update the "read" date.
