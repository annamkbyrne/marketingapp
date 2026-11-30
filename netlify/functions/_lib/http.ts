// _lib/http.ts: response helpers, request guards, structured logging and the owner check (owner: Quinn).
// Rook §3.2 (Origin), §3.3 (codes), §3.4 (order), §3.7 (headers), §3.9 (logging), T13 (cheap token pre-checks).
// Error body shape follows Arlo's api.md: { error: { code, message } }.
import type { AppConfig } from "./config";
import { requireSuperAdmin, type CreateClientFn } from "./supabase-auth";

// ---------------------------------------------------------------- headers and responses

/** Netlify [[headers]] don't apply to function responses, so every response gets these (Rook §3.7). No CORS headers, ever. */
export function secureHeaders(extra: Record<string, string> = {}): Headers {
  return new Headers({
    "cache-control": "no-store",
    "x-content-type-options": "nosniff",
    "content-security-policy": "default-src 'none'; frame-ancestors 'none'",
    "referrer-policy": "no-referrer",
    "content-type": "application/json; charset=utf-8",
    ...extra,
  });
}

export function json(status: number, body: unknown, extra: Record<string, string> = {}): Response {
  return new Response(JSON.stringify(body), { status, headers: secureHeaders(extra) });
}

export type ErrorCode =
  | "bad_request" | "unauthorized" | "bad_origin" | "forbidden" | "not_found" | "method_not_allowed"
  | "wrong_status" | "too_large" | "unsupported_media_type" | "not_allowed" | "busy" | "budget_exceeded"
  | "upstream_error" | "auth_unavailable" | "not_configured" | "internal";

const MESSAGES: Record<ErrorCode, string> = {
  bad_request: "The request wasn't valid.",
  unauthorized: "Sign in required.",
  bad_origin: "This request isn't allowed.",
  forbidden: "This account can't use Agents.",
  not_found: "Not found.",
  method_not_allowed: "Method not allowed.",
  wrong_status: "This proposal was already decided.",
  too_large: "The request is too large.",
  unsupported_media_type: "Send JSON.",
  not_allowed: "This proposal touches files agents aren't allowed to change.",
  busy: "Another reply is still running.",
  budget_exceeded: "The daily limit for AI use has been reached. It resets tomorrow.",
  upstream_error: "A service we depend on had a problem. Try again.",
  auth_unavailable: "Couldn't check your sign-in. Try again.",
  not_configured: "The console isn't set up yet.",
  internal: "Something went wrong. Try again.",
};

export function errorResponse(status: number, code: ErrorCode, extraBody: Record<string, unknown> = {}, extraHeaders: Record<string, string> = {}): Response {
  const headers = status === 401 ? { "www-authenticate": "Bearer", ...extraHeaders } : extraHeaders;
  return json(status, { error: { code, message: MESSAGES[code] }, ...extraBody }, headers);
}

// ---------------------------------------------------------------- logging (Rook §3.9)

const LOG_KEYS = new Set([
  "fn", "requestId", "status", "reason", "userId", "agentId", "proposalId", "usage", "commitSha",
  "ms", "upstreamStatus", "upstreamRequestId", "variable", "path", "turns", "result", "fileCount", "context", "branch",
]);

/**
 * One JSON line. Only allow-listed keys are written, strings are truncated to 200 chars.
 * NEVER pass tokens, headers, bodies, prompts, file contents, emails or env values.
 */
export function logEvent(fields: Record<string, unknown>): void {
  const out: Record<string, unknown> = { t: new Date().toISOString() };
  for (const [k, v] of Object.entries(fields)) {
    if (!LOG_KEYS.has(k) || v === undefined) continue;
    out[k] = typeof v === "string" ? v.slice(0, 200) : v;
  }
  console.log(JSON.stringify(out));
}

// ---------------------------------------------------------------- guards

/** 405 with Allow for anything but `method` (OPTIONS included: we never answer preflights, Rook T8). */
export function requireMethod(req: Request, method: "GET" | "POST"): Response | null {
  return req.method === method ? null : errorResponse(405, "method_not_allowed", {}, { allow: method });
}

/** Rook §3.2: Origin must be present and equal the request's own origin; Sec-Fetch-Site, if sent, same-origin. */
export function requireSameOrigin(req: Request): Response | null {
  const origin = req.headers.get("origin");
  const site = req.headers.get("sec-fetch-site");
  if (!origin || origin !== new URL(req.url).origin) return errorResponse(403, "bad_origin");
  if (site !== null && site !== "same-origin") return errorResponse(403, "bad_origin");
  return null;
}

export function requireJson(req: Request): Response | null {
  const ct = (req.headers.get("content-type") ?? "").split(";")[0].trim().toLowerCase();
  return ct === "application/json" ? null : errorResponse(415, "unsupported_media_type");
}

/** Read the body as text, refusing more than `maxBytes` (checked on content-length AND while reading). */
export async function readBodyCapped(req: Request, maxBytes: number): Promise<{ ok: true; text: string } | { ok: false; response: Response }> {
  const tooLarge = { ok: false as const, response: errorResponse(413, "too_large") };
  const declared = Number(req.headers.get("content-length"));
  if (Number.isFinite(declared) && declared > maxBytes) return tooLarge;
  if (!req.body) return { ok: true, text: "" };
  const reader = req.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return tooLarge;
    }
    chunks.push(value);
  }
  return { ok: true, text: new TextDecoder().decode(Buffer.concat(chunks)) };
}

// ---------------------------------------------------------------- owner check

/**
 * Cheap pre-filter (Rook §3.1 steps 2-3, T13, S4): JWT shape, length, unverified exp in the future and iss equal to
 * one of ours. These checks can only REJECT; nothing from the payload is used afterwards. Identity comes from getUser.
 * Returns null when the token passes, or the log reason ("bad_token" or "bad_token_iss").
 */
export function tokenPrecheck(authorization: string | null, issuers: readonly string[], nowMs = Date.now()): null | "bad_token" | "bad_token_iss" {
  if (!authorization || authorization.length > 4096 + 7) return "bad_token";
  const m = /^Bearer ([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)\.([A-Za-z0-9_-]+)$/i.exec(authorization);
  if (!m) return "bad_token";
  try {
    const payload = JSON.parse(Buffer.from(m[2], "base64url").toString("utf8")) as { exp?: unknown; iss?: unknown };
    if (typeof payload !== "object" || payload === null) return "bad_token";
    if (typeof payload.exp !== "number" || payload.exp * 1000 <= nowMs) return "bad_token";
    if (typeof payload.iss !== "string" || !issuers.includes(payload.iss)) return "bad_token_iss";
    return null;
  } catch {
    return "bad_token";
  }
}

/** Boolean form kept for existing callers: true when the token passes the pre-check. */
export function tokenPrefilter(authorization: string | null, supabaseUrlOrIssuers: string | readonly string[], nowMs = Date.now()): boolean {
  const issuers = typeof supabaseUrlOrIssuers === "string" ? [`${supabaseUrlOrIssuers}/auth/v1`] : supabaseUrlOrIssuers;
  return tokenPrecheck(authorization, issuers, nowMs) === null;
}

export type Owner = { id: string };
export type OwnerResult = { ok: true; user: Owner } | { ok: false; response: Response };

/** Test seam only (unit tests use a stubbed global fetch instead where possible). */
export type OwnerDeps = { createClientFn?: CreateClientFn; now?: () => number };

/**
 * Steps 2-4 of api.md's check order: bearer → JWT pre-check → getUser → app_metadata.role === "super_admin"
 * (+ CONSOLE_OWNER_IDS). The pre-check ALWAYS runs (Rook S4): Nico's local Supabase mock issues JWT-shaped tokens
 * with the right iss, so there is no test-mode skip.
 */
export async function requireOwner(req: Request, cfg: AppConfig, fn: string, requestId?: string, deps: OwnerDeps = {}): Promise<OwnerResult> {
  if (!cfg.supabase) {
    logEvent({ fn, requestId, status: 503, reason: "config_invalid" });
    return { ok: false, response: errorResponse(503, "not_configured") };
  }
  const authorization = req.headers.get("authorization");
  if (!authorization) {
    logEvent({ fn, requestId, status: 401, reason: "no_token" });
    return { ok: false, response: errorResponse(401, "unauthorized") };
  }
  const pre = tokenPrecheck(authorization, cfg.supabase.issuers, (deps.now ?? Date.now)());
  if (pre) {
    logEvent({ fn, requestId, status: 401, reason: pre });
    return { ok: false, response: errorResponse(401, "unauthorized") };
  }
  const r = await requireSuperAdmin(req, { supabaseUrl: cfg.supabase.url, anonKey: cfg.supabase.anonKey, createClientFn: deps.createClientFn });
  if (!r.ok) {
    const reason = r.status === 503 ? "auth_unavailable" : r.status === 403 ? "not_super_admin" : "bad_token";
    logEvent({ fn, requestId, status: r.status, reason });
    const code: ErrorCode = r.status === 503 ? "auth_unavailable" : r.status === 403 ? "forbidden" : "unauthorized";
    return { ok: false, response: errorResponse(r.status, code) };
  }
  if (cfg.consoleOwnerIds && !cfg.consoleOwnerIds.includes(r.user.id)) {
    logEvent({ fn, requestId, status: 403, reason: "not_super_admin", userId: r.user.id });
    return { ok: false, response: errorResponse(403, "forbidden") };
  }
  return { ok: true, user: { id: r.user.id } }; // id only onward; no email or metadata (Rook §3.1 step 6)
}
