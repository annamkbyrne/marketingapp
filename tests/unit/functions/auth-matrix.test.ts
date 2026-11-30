// Rook §5 items 1-16 and 38, run against EVERY console endpoint.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import agentsList from "../../../netlify/functions/agents-list.mts";
import agentChat from "../../../netlify/functions/agent-chat.mts";
import proposalGet from "../../../netlify/functions/proposal-get.mts";
import proposalApprove from "../../../netlify/functions/proposal-approve.mts";
import proposalReject from "../../../netlify/functions/proposal-reject.mts";
import { assertSecureHeaders, captureLogs, ctx, installFakes, jwt, req, resetBlobs, setTestEnv, TOKENS, TEST_API_KEY, TEST_EMAIL, TEST_GH_TOKEN, validPayload, type Fakes } from "./harness";

const PID = "p_AAAAAAAAAAAAAAAAAAAAAA";
const chatBody = JSON.stringify({ agentId: "content-editor", messages: [{ role: "user", content: "hi" }] });
type Ep = { name: string; method: "GET" | "POST"; fn: (r: Request, c: any) => Promise<Response>; path: string; params?: Record<string, string>; body?: string };
const ENDPOINTS: Ep[] = [
  { name: "GET /api/agents", method: "GET", fn: agentsList, path: "/api/agents" },
  { name: "POST /api/agent-chat", method: "POST", fn: agentChat, path: "/api/agent-chat", body: chatBody },
  { name: "GET /api/proposals/:id", method: "GET", fn: proposalGet, path: `/api/proposals/${PID}`, params: { id: PID } },
  { name: "POST approve", method: "POST", fn: proposalApprove, path: `/api/proposals/${PID}/approve`, params: { id: PID } },
  { name: "POST reject", method: "POST", fn: proposalReject, path: `/api/proposals/${PID}/reject`, params: { id: PID } },
];

let fakes: Fakes;
let logs: string[];
beforeEach(() => { logs = captureLogs(); setTestEnv(); resetBlobs(); fakes = installFakes(); });
afterEach(() => {
  // §5.42: no token, key or email ever reaches the logs.
  const all = logs.join("\n");
  for (const secret of [...Object.values(TOKENS), TEST_API_KEY, TEST_GH_TOKEN, TEST_EMAIL, "anon-public-key"]) expect(all).not.toContain(secret);
  vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks();
});

const call = async (ep: Ep, o: Parameters<typeof req>[1] = {}) => {
  const res = await ep.fn(req(ep.path, { method: ep.method, body: ep.body, ...o }), ctx(ep.params));
  assertSecureHeaders(res);
  return res;
};

describe.each(ENDPOINTS)("$name", (ep) => {
  it("no Authorization → 401 + WWW-Authenticate, JSON, and Supabase is never called (§5.1)", async () => {
    const res = await call(ep, { token: null });
    expect(res.status).toBe(401);
    expect(res.headers.get("www-authenticate")).toBe("Bearer");
    expect(res.headers.get("content-type")).toContain("application/json");
    expect((await res.json()).error.code).toBe("unauthorized");
    expect(fakes.calls.supabase).toBe(0);
  });

  it("malformed, oversized, expired or foreign-issuer tokens → 401 with no Supabase call (§5.2-4)", async () => {
    for (const authorization of ["Basic dXNlcjpwYXNz", "Bearer aaa.bbb", `Bearer ${"a".repeat(2500)}.${"b".repeat(2500)}.c`, `Bearer ${TOKENS.expired}`, `Bearer ${TOKENS.otherIss}`, "Bearer not-a-jwt-at-all-xxxxxxxxxxxx"]) {
      const res = await call(ep, { token: null, headers: { authorization } });
      expect(res.status).toBe(401);
    }
    expect(fakes.calls.supabase).toBe(0);
  });

  it("Supabase says the token is invalid → 401 (§5.5)", async () => {
    expect((await call(ep, { token: TOKENS.revoked })).status).toBe(401);
    expect(fakes.calls.supabase).toBe(1);
  });

  it("Supabase unreachable → 503, never 200 (§5.6)", async () => {
    const res = await call(ep, { token: TOKENS.supabaseDown });
    expect(res.status).toBe(503);
    expect((await res.json()).error.code).toBe("auth_unavailable");
  });

  it("valid users without exactly app_metadata.role === 'super_admin' → 403 (§5.7-10)", async () => {
    for (const token of [TOKENS.member, TOKENS.metaSpoof, TOKENS.claimSpoof, TOKENS.wrongCase, TOKENS.trailingSpace, TOKENS.arrayRole]) {
      const res = await call(ep, { token });
      expect(res.status).toBe(403);
      expect((await res.json()).error.code).toBe("forbidden");
    }
  });

  it("CONSOLE_OWNER_IDS set to another id → 403 even for a super_admin (§5.11)", async () => {
    setTestEnv({ CONSOLE_OWNER_IDS: "someone-else" });
    expect((await call(ep)).status).toBe(403);
  });

  it("token only in ?access_token= or a cookie → 401 (§5.12-13)", async () => {
    const r1 = await ep.fn(req(`${ep.path}?access_token=${TOKENS.owner}`, { method: ep.method, body: ep.body, token: null }), ctx(ep.params));
    const r2 = await ep.fn(req(ep.path, { method: ep.method, body: ep.body, token: null, headers: { cookie: `sb-access-token=${TOKENS.owner}` } }), ctx(ep.params));
    expect([r1.status, r2.status]).toEqual([401, 401]);
  });

  it("OPTIONS and the wrong method → 405 with Allow (§5.15-16)", async () => {
    for (const method of ["OPTIONS", ep.method === "GET" ? "POST" : "GET"]) {
      const res = await ep.fn(req(ep.path, { method, origin: null, body: method === "POST" ? "{}" : undefined }), ctx(ep.params));
      assertSecureHeaders(res);
      expect(res.status).toBe(405);
      expect(res.headers.get("allow")).toBe(ep.method);
    }
  });

  if (ep.method === "POST") {
    it("missing or foreign Origin, or Sec-Fetch-Site cross-site → 403 before any Supabase call (§5.14)", async () => {
      for (const o of [{ origin: null }, { origin: "https://evil.example" }, { headers: { "sec-fetch-site": "cross-site" } }] as const) {
        const res = await call(ep, o as any);
        expect(res.status).toBe(403);
        expect((await res.json()).error.code).toBe("bad_origin");
      }
      expect(fakes.calls.supabase).toBe(0);
    });
  }
});

describe("no side effects before auth (§5.17-18)", () => {
  it("chat with a 403 user: Claude gets 0 requests and the budget is unchanged", async () => {
    const res = await call(ENDPOINTS[1], { token: TOKENS.member });
    expect(res.status).toBe(403);
    expect(fakes.calls.anthropic).toHaveLength(0);
    expect([...globalThis.__SOLO_BLOBS__!.keys()].filter((k) => k.startsWith("usage/"))).toEqual([]);
  });
});

describe("token iss pre-check (Rook S4, Atlas fix round)", () => {
  const ep = ENDPOINTS[0];
  it("a foreign iss → 401, logged as bad_token_iss, Supabase never called", async () => {
    const res = await call(ep, { token: TOKENS.otherIss });
    expect(res.status).toBe(401);
    expect(fakes.calls.supabase).toBe(0);
    expect(logs.join("\n")).toContain('"reason":"bad_token_iss"');
  });

  it("an expired token is logged as bad_token, not bad_token_iss", async () => {
    await call(ep, { token: TOKENS.expired });
    expect(logs.join("\n")).toContain('"reason":"bad_token"');
    expect(logs.join("\n")).not.toContain("bad_token_iss");
  });

  it("the project issuer passes the pre-check (Supabase is asked)", async () => {
    expect((await call(ep, { token: TOKENS.owner })).status).toBe(200);
    expect(fakes.calls.supabase).toBe(1);
  });

  it("the SUPABASE_CUSTOM_DOMAIN issuer passes the pre-check only when that variable is set", async () => {
    const customIss = jwt(validPayload({ iss: "https://auth.example.com/auth/v1", sub: "custom-1" }));
    expect((await call(ep, { token: customIss })).status).toBe(401);
    expect(fakes.calls.supabase).toBe(0); // no custom domain configured → rejected before Supabase
    setTestEnv({ SUPABASE_CUSTOM_DOMAIN: "https://auth.example.com" });
    expect((await call(ep, { token: customIss })).status).toBe(401); // the fake Supabase doesn't know this token
    expect(fakes.calls.supabase).toBe(1); // ...but it got past the pre-check
  });

  it("the pre-check also runs when test overrides are allowed (no test-mode skip)", async () => {
    setTestEnv({ ALLOW_TEST_OVERRIDES: "1", CONTEXT: "dev" });
    for (const t of [TOKENS.otherIss, "not-a-jwt"]) expect((await call(ep, { token: t })).status).toBe(401);
    expect(fakes.calls.supabase).toBe(0);
  });
});
