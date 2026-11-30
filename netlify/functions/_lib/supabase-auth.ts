// _lib/supabase-auth.ts: owner check for Agent Console functions.
// Rule: Bearer token -> supabase.auth.getUser(token) -> user.app_metadata?.role === "super_admin".
// app_metadata can only be changed server-side; user_metadata is editable by the user, so it is NEVER read here.
import { createClient } from "@supabase/supabase-js";

export type AuthUser = { id: string; email?: string; role: "super_admin" };

export type AuthResult =
  | { ok: true; user: AuthUser }
  | { ok: false; status: 401 | 403 | 503; reason: string };

/** The small slice of the supabase-js client we use. Tests supply a fake. */
export type AuthClient = {
  auth: {
    getUser(jwt: string): Promise<{
      data: { user: { id: string; email?: string; app_metadata?: Record<string, unknown> } | null };
      error: { message?: string } | null;
    }>;
  };
};

export type CreateClientFn = (url: string, anonKey: string, options: unknown) => AuthClient;

export type RequireSuperAdminOptions = {
  supabaseUrl: string;
  anonKey: string;
  createClientFn?: CreateClientFn;
  /** fetch used by supabase-js. Default: global fetch with a 5 s timeout (Rook §3.1 step 4). */
  fetchFn?: typeof fetch;
};

export const AUTH_TIMEOUT_MS = 5000;

/** Global fetch with an AbortSignal timeout, resolved at call time so tests can stub globalThis.fetch. */
export const timeoutFetch: typeof fetch = (input, init) => {
  const timeout = AbortSignal.timeout(AUTH_TIMEOUT_MS);
  const signal = init?.signal ? AbortSignal.any([init.signal, timeout]) : timeout;
  return globalThis.fetch(input, { ...init, signal });
};

const MAX_TOKEN_LENGTH = 8192;

/** Returns the token from "Authorization: Bearer <token>", or null. Never logs it. */
export function extractBearer(req: Request): string | null {
  const header = req.headers.get("authorization");
  if (!header) return null;
  const m = /^Bearer\s+(\S+)$/i.exec(header.trim());
  if (!m || m[1].length > MAX_TOKEN_LENGTH) return null;
  return m[1];
}

export async function requireSuperAdmin(req: Request, opts: RequireSuperAdminOptions): Promise<AuthResult> {
  const token = extractBearer(req);
  if (!token) return { ok: false, status: 401, reason: "Sign in required." };
  if (!opts.supabaseUrl || !opts.anonKey) return { ok: false, status: 503, reason: "Sign-in is not configured." };

  const make: CreateClientFn = opts.createClientFn ?? (createClient as unknown as CreateClientFn);
  let result: Awaited<ReturnType<AuthClient["auth"]["getUser"]>>;
  try {
    // No session persistence or token refresh: a function call is stateless.
    const supabase = make(opts.supabaseUrl, opts.anonKey, {
      auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
      global: { fetch: opts.fetchFn ?? timeoutFetch },
    });
    // Validates the JWT against the Supabase Auth server (not just its signature).
    result = await supabase.auth.getUser(token);
  } catch {
    // Fail closed: no access. 503 (not 401) so the browser doesn't drop a good session during an outage
    // (api.md check 3, Rook §3.1 step 4). The caller logs "auth_unavailable" without the token.
    return { ok: false, status: 503, reason: "Could not verify your session." };
  }

  // supabase-js returns network failures, timeouts and 5xx as AuthRetryableFetchError (auth-js 2.119 lib/fetch.js).
  // A Supabase rate limit (AuthApiError 429) or other 5xx is also "can't verify right now", not "bad session" (Kai, Wave 3).
  const authErr = result.error as { name?: string; status?: number } | null;
  if (
    authErr &&
    (authErr.name === "AuthRetryableFetchError" ||
      authErr.status === 429 ||
      (typeof authErr.status === "number" && authErr.status >= 500))
  )
    return { ok: false, status: 503, reason: "Could not verify your session." };
  const user = result.data?.user;
  if (result.error || !user) return { ok: false, status: 401, reason: "Your session is not valid. Sign in again." };

  if (user.app_metadata?.role !== "super_admin") return { ok: false, status: 403, reason: "This area is for the owner only." };

  return { ok: true, user: { id: user.id, email: user.email, role: "super_admin" } };
}
