// HISTORICAL: the shipped app uses Supabase Auth (ADR 0002/0003); kept as a reference for the pattern, not for this app.
// Worked example: netlify/edge-functions/member-gate.ts (Deno runtime — Web APIs only, no node: imports).
// Members' cookie format: sj_member=<expiresAtMs>.<base64url HMAC-SHA256(SESSION_SECRET, expiresAtMs)>
// Valid → continue the request chain (return undefined). Missing/invalid/expired → redirect to /login/.
// Netlify.env.get reads env vars in edge functions; Context gives cookies, next(), site, requestId.
declare const Netlify: { env: { get(name: string): string | undefined } };
type Ctx = { cookies: { get(name: string): string | undefined } };

const b64url = (buf: ArrayBuffer) =>
  btoa(String.fromCharCode(...new Uint8Array(buf))).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");

export async function sign(secret: string, value: string): Promise<string> {
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(secret), { name: "HMAC", hash: "SHA-256" }, false, ["sign"]);
  return b64url(await crypto.subtle.sign("HMAC", key, new TextEncoder().encode(value)));
}

function constantTimeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  return diff === 0;
}

export default async function memberGate(request: Request, context: Ctx): Promise<Response | undefined> {
  const secret = Netlify.env.get("SESSION_SECRET");
  const raw = context.cookies.get("sj_member");
  if (secret && raw) {
    const [expires, sig] = raw.split(".");
    if (expires && sig && Number(expires) > Date.now() && constantTimeEqual(sig, await sign(secret, expires))) return; // continue
  }
  const login = new URL("/login/", request.url);
  login.searchParams.set("next", new URL(request.url).pathname);
  return Response.redirect(login.toString(), 302);
}

export const config = { path: ["/library/*", "/downloads/*", "/files/*"] };
