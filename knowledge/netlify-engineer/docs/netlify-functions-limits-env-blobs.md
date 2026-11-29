# Netlify: Functions, limits, environment variables, Blobs

Sources (read 2026-11-29):
- https://docs.netlify.com/build/functions/overview/
- https://docs.netlify.com/build/functions/get-started/
- https://docs.netlify.com/build/functions/configuration/
- https://docs.netlify.com/build/functions/api/
- https://docs.netlify.com/build/functions/background-functions/
- https://docs.netlify.com/build/functions/environment-variables/
- https://docs.netlify.com/build/environment-variables/overview/
- https://docs.netlify.com/build/data-and-storage/netlify-blobs/
- https://docs.netlify.com/manage/security/secure-access-to-sites/rate-limiting/

## Functions
- Files go in `netlify/functions/` (the default). A file can sit directly in the folder, or in a subfolder whose entry is `index` or matches the folder name. If a `.js` and a `.ts` file share a name, "the JavaScript function is deployed and the TypeScript file is ignored." Use `.mts` or `.mjs` for ES modules.
- Handler: `export default async (req: Request, context: Context) => Response`, with `export const config: Config = { path: "/hello" }`.
- Local testing: framework dev servers with `@netlify/vite-plugin`, or `netlify dev`. These emulate functions, edge functions, Blobs and env vars.

## Time limits
| Type | Limit |
|---|---|
| Synchronous | **60 s** |
| Streaming (return a `ReadableStream` body) | **60 s**, **20 MB** response |
| Background (`config.background = true`) | **15 min**. The caller gets an empty **202**, there's no response body and no streaming. On error, Netlify retries after 1 minute, then after 2 more. |
| Scheduled | 30 s |
- Memory and vCPU config: credit-based Pro and Enterprise only. Region config: Pro and Enterprise.

## Environment variables
- Use the **Functions** scope: "securely provide sensitive values for your functions to use while they run – values such as API keys and tokens."
- Variables set in the Netlify UI, CLI or API are available to functions. Variables in `netlify.toml` are **not**.
- Read them with `process.env.NAME` in functions, or `Netlify.env.get("NAME")` in edge functions.

## Blobs
- `getStore(name)` is site-wide and persists across deploys. `getDeployStore()` is scoped to one deploy.
- The default is **eventual consistency**: updates and deletes propagate within 60 s. Opt in per store with `getStore({ name, consistency: "strong" })`, or per read with `store.get(key, { consistency: "strong" })`.
- Limits: object ≤ 5 GB, metadata ≤ 2 KB, key ≤ 600 bytes with no leading `/`, store name ≤ 64 bytes with no `/` or `:`.
- Methods: `get`, `getWithMetadata`, `getMetadata`, `set`, `setJSON`, `delete`, `list`, plus `listStores` and `deleteAll`. Inside functions, the site ID and token are set automatically.
- "Optimized for frequent reads and infrequent writes."

## Rate limiting (code-based)
```ts
export const config = { path: "/api/auth/login", rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] } };
```
- The default action blocks with **429**. Alternatively `action: "rewrite"` with `to: "/path"`.
- Rules per project: **Free/Starter/Personal 2**, Pro 5, Enterprise 100. Rules in the UI are Enterprise with High-Performance Edge only.
