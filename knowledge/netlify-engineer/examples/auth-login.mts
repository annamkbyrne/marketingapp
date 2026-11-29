// Worked example: netlify/functions/auth-login.mts — a Netlify Function with a code-based rate limit.
// In the real function, `deps` comes from getStore({ name: "sessions", consistency: "strong" }) and process.env.
import type { Config, Context } from "@netlify/functions";
import { verifyPassword } from "../../security-expert/examples/password-hash.mts";
import { createSession, type Store } from "../../security-expert/examples/session-and-csrf.mts";

export type Deps = { store: Store; adminHash: string; sessionSecret: string; siteOrigin: string };

// Functions set their own headers: netlify.toml [[headers]] only apply to static files.
const HEADERS = { "content-type": "application/json", "cache-control": "no-store", "x-content-type-options": "nosniff" };
const json = (status: number, body: unknown, extra: Record<string, string> = {}) =>
  new Response(JSON.stringify(body), { status, headers: { ...HEADERS, ...extra } });

export function makeHandler(deps: Deps) {
  return async (req: Request, _context?: Context): Promise<Response> => {
    if (req.method !== "POST") return json(405, { error: "Method not allowed" });
    if (req.headers.get("origin") !== deps.siteOrigin) return json(403, { error: "Forbidden" });
    let password: unknown;
    try { ({ password } = await req.json()); } catch { return json(400, { error: "Bad request" }); }
    if (typeof password !== "string" || password.length > 256) return json(400, { error: "Bad request" });
    if (!(await verifyPassword(password, deps.adminHash))) return json(401, { error: "That password didn't work." });
    const { cookie, csrfToken } = createSession(deps.store, deps.sessionSecret);
    return json(200, { ok: true, csrfToken }, { "set-cookie": cookie });
  };
}

export const config: Config = {
  path: "/api/auth/login",
  method: "POST",
  rateLimit: { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] }, // 429 after 5 tries/min per IP
};
