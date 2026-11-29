# Netlify: headers, Edge Functions, deploys and build hooks

Sources (read 2026-11-29):
- https://docs.netlify.com/manage/routing/headers/
- https://docs.netlify.com/build/edge-functions/api/
- https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/
- https://docs.netlify.com/build/configure-builds/build-hooks/

## Custom headers
```toml
[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
```
- Or a `_headers` file in the publish directory: a path line, then indented `Name: value` lines.
- **Limitation (important):** "Custom headers apply only to files Netlify serves from our own backing store." For content from a function or edge function, "the function should return any required headers instead." So every function sets its own `cache-control: no-store` and security headers.
- Wildcards (`*`) can go anywhere in a path segment. Placeholders (`:name`) must start a segment. You can't combine the two in one segment.
- Multi-value headers: repeat the line in `_headers`, or use a `'''multiline'''` string in TOML. Netlify joins them into one header.
- Headers are global for all deploy contexts unless you use per-context header files.

## Edge Functions
- Signature: `export default async (request: Request, context: Context) => Response | URL | undefined`, with `export const config: Config = { path: "/" }`.
- Return a `Response` (endpoint), `Response.redirect(url)` (redirect), a `URL` (same-site rewrite), or `undefined` / `context.next()` (continue as middleware).
- `context.cookies.get(name)`, `context.next()`, `context.waitUntil(promise)`, `context.site.url`, `context.requestId`.
- A request body can only be read once. Pass `context.next(new Request(req, { body }))` if you read it.
- Runtime: **Deno**. Env vars via `Netlify.env.get(name)` / `Netlify.env.has(name)`.

## Deploys and rollback
- **Rollback**: "publish one of the previous deploys … Use the Publish Deploy button on the detail page of any successful deploy. This doesn't trigger a new deploy … Rollbacks are instantaneous."
- With auto publishing on, "any new Git-triggered production deploys will overwrite the previously rolled back version." Lock first if you need the rollback to hold.
- **Lock** (stop auto publishing): "New deploys won't be published to the main site, although Netlify will still build them." Unlock to resume.
- Cancel a deploy from its detail page. Retry a deploy from the latest branch commit, optionally with a cleared cache.
- Retention: deploys are deleted after 30 days (90 on paid plans), except the published deploy and the latest successful production and branch deploys.

## Build hooks
- A POST to a unique URL triggers a build, with optional `trigger_branch` and `trigger_title`. Create one in Project configuration → Build & deploy → Continuous deployment → Build hooks. Treat the URL as a secret.
