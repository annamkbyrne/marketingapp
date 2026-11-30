// HISTORICAL: the shipped app uses Supabase Auth (ADR 0002/0003); kept as a reference for the pattern, not for this app.
// Worked example: admin session cookie + session-bound CSRF token (OWASP signed double-submit).
// See ../docs/owasp-passwords-sessions-csrf.md. Session records live in Netlify Blobs (strong consistency);
// here a Map stands in for the store so the example runs anywhere.
import { createHmac, randomBytes, timingSafeEqual } from "node:crypto";

export const COOKIE = "__Host-sj_admin";
const ABSOLUTE_MS = 8 * 60 * 60 * 1000; // 8 h absolute timeout
const IDLE_MS = 30 * 60 * 1000;          // 30 min idle timeout

export type SessionRecord = { createdAt: number; lastSeen: number };
export type Store = Map<string, SessionRecord>;

const mac = (secret: string, value: string) => createHmac("sha256", secret).update(value).digest("base64url");
const safeEqual = (a: string, b: string) => {
  const x = Buffer.from(a), y = Buffer.from(b);
  return x.length === y.length && timingSafeEqual(x, y);
};

/** Call after a successful password check. Always a NEW id (prevents session fixation). */
export function createSession(store: Store, secret: string, now = Date.now()) {
  const id = randomBytes(32).toString("base64url"); // 256 bits > OWASP's 64-bit minimum
  store.set(id, { createdAt: now, lastSeen: now });
  const cookie = `${COOKIE}=${id}.${mac(secret, id)}; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=${ABSOLUTE_MS / 1000}`;
  return { id, cookie, csrfToken: mac(secret, `csrf:${id}`) };
}

export function readSession(store: Store, secret: string, cookieHeader: string | null, now = Date.now()): string | null {
  const raw = (cookieHeader ?? "").split(/;\s*/).find((c) => c.startsWith(`${COOKIE}=`))?.slice(COOKIE.length + 1);
  if (!raw) return null;
  const [id, sig] = raw.split(".");
  if (!id || !sig || !safeEqual(sig, mac(secret, id))) return null; // never accept an id we didn't sign
  const rec = store.get(id);
  if (!rec) return null;                                             // logged out or never created
  if (now - rec.createdAt > ABSOLUTE_MS || now - rec.lastSeen > IDLE_MS) { store.delete(id); return null; }
  rec.lastSeen = now;
  return id;
}

/** For state-changing requests: same origin + valid session-bound CSRF token. */
export function checkStateChange(req: Request, siteOrigin: string, sessionId: string, secret: string): boolean {
  if (req.headers.get("origin") !== siteOrigin) return false;
  const site = req.headers.get("sec-fetch-site");
  if (site && site !== "same-origin") return false;
  const token = req.headers.get("x-csrf-token") ?? "";
  return safeEqual(token, mac(secret, `csrf:${sessionId}`));
}

export function logout(store: Store, sessionId: string): string {
  store.delete(sessionId); // server-side invalidation is the part that matters
  return `${COOKIE}=; Path=/; HttpOnly; Secure; SameSite=Strict; Max-Age=0`;
}
