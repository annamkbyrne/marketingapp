import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { getConfig, githubCfg, validateOverrideUrl, ConfigError, PROD_ANTHROPIC_URL, PROD_GITHUB_API_URL } from "../../../netlify/functions/_lib/config";
import { makeClient } from "../../../netlify/functions/_lib/claude";
import handler from "../../../netlify/functions/config.mts";
import approveHandler from "../../../netlify/functions/proposal-approve.mts";
import { assertSecureHeaders, captureLogs, ctx, installFakes, req, resetBlobs, setTestEnv, SUPA } from "./harness";

const env = (o: Record<string, string>) => ({ SUPABASE_URL: SUPA, SUPABASE_ANON_KEY: "anon", ...o });

describe("getConfig: upstream overrides (Rook §3.5, §5.33-36)", () => {
  let logs: string[];
  beforeEach(() => { logs = captureLogs(); });
  afterEach(() => vi.restoreAllMocks());

  it("ignores ANTHROPIC_BASE_URL / GITHUB_API_URL without the flag, and logs the NAME only", () => {
    const c = getConfig(env({ ANTHROPIC_BASE_URL: "http://evil.example", GITHUB_API_URL: "https://evil.example" }));
    expect(c.anthropic.baseURL).toBe(PROD_ANTHROPIC_URL);
    expect(c.github.apiUrl).toBe(PROD_GITHUB_API_URL);
    expect(logs.join("\n")).toContain("override_ignored");
    expect(logs.join("\n")).toContain("ANTHROPIC_BASE_URL");
    expect(logs.join("\n")).not.toContain("evil.example");
  });

  it("ignores overrides in production even with the flag (env CONTEXT or context.deploy.context)", () => {
    const o = { ALLOW_TEST_OVERRIDES: "1", ANTHROPIC_BASE_URL: "http://127.0.0.1:9999/anthropic" };
    expect(getConfig(env({ ...o, CONTEXT: "production" })).anthropic.baseURL).toBe(PROD_ANTHROPIC_URL);
    expect(getConfig(env({ ...o, CONTEXT: "dev" }), { deploy: { context: "production" } }).anthropic.baseURL).toBe(PROD_ANTHROPIC_URL);
    expect(getConfig(env({ ...o, CONTEXT: "dev" })).anthropic.baseURL).toBe("http://127.0.0.1:9999/anthropic");
  });

  it("an honoured override must be https or loopback http, else a startup error", () => {
    const o = { ALLOW_TEST_OVERRIDES: "1", CONTEXT: "dev" };
    expect(() => getConfig(env({ ...o, ANTHROPIC_BASE_URL: "http://example.com" }))).toThrow(ConfigError);
    expect(() => getConfig(env({ ...o, GITHUB_API_URL: "ftp://127.0.0.1" }))).toThrow(ConfigError);
    expect(() => validateOverrideUrl("X", "http://user:pw@localhost:1")).toThrow(ConfigError);
    expect(getConfig(env({ ...o, GITHUB_API_URL: "http://localhost:9999/github/" })).github.apiUrl).toBe("http://localhost:9999/github");
  });

  it("SUPABASE_URL must be https://<ref>.supabase.co outside test mode; localhost only with overrides", () => {
    expect(getConfig(env({ SUPABASE_URL: "https://evil.example" })).supabase).toBeNull();
    expect(getConfig(env({ SUPABASE_URL: "http://abcdefghijklmnopqrst.supabase.co" })).supabase).toBeNull();
    expect(getConfig(env({ SUPABASE_URL: "https://x.supabase.co.evil.example" })).supabase).toBeNull();
    expect(getConfig(env({ SUPABASE_URL: "http://localhost:8888/supabase" })).supabase).toBeNull();
    expect(getConfig(env({ SUPABASE_URL: "http://localhost:8888/supabase", ALLOW_TEST_OVERRIDES: "1", CONTEXT: "dev" })).supabase?.url).toBe("http://localhost:8888/supabase");
    // Atlas (fix round): a custom domain in SUPABASE_URL is a config error now; it only goes in SUPABASE_CUSTOM_DOMAIN.
    expect(getConfig(env({ SUPABASE_URL: "https://auth.example.com", SUPABASE_CUSTOM_DOMAIN: "https://auth.example.com" })).supabase).toBeNull();
    expect(logs.join("\n")).toContain("must be the project URL");
    expect(getConfig(env({})).supabase?.url).toBe(SUPA);
    expect(logs.join("\n")).not.toContain("evil.example");
  });

  it("token issuers: the project issuer, plus SUPABASE_CUSTOM_DOMAIN's when it is a valid https origin (Rook S4)", () => {
    expect(getConfig(env({})).supabase?.issuers).toEqual([`${SUPA}/auth/v1`]);
    expect(getConfig(env({ SUPABASE_CUSTOM_DOMAIN: "https://auth.example.com/" })).supabase?.issuers).toEqual([`${SUPA}/auth/v1`, "https://auth.example.com/auth/v1"]);
    for (const bad of ["http://auth.example.com", "https://auth.example.com/path", "https://u:p@auth.example.com", "not a url"]) {
      expect(getConfig(env({ SUPABASE_CUSTOM_DOMAIN: bad })).supabase?.issuers, bad).toEqual([`${SUPA}/auth/v1`]);
    }
    expect(logs.join("\n")).toContain("SUPABASE_CUSTOM_DOMAIN");
  });

  it("the Anthropic client ALWAYS gets an explicit baseURL, even if ANTHROPIC_BASE_URL is in the env (T16)", () => {
    vi.stubEnv("ANTHROPIC_BASE_URL", "http://evil.example");
    try {
      const c = getConfig(env({ ANTHROPIC_BASE_URL: "http://evil.example" }));
      expect(makeClient({ apiKey: "k", baseURL: c.anthropic.baseURL }).baseURL).toBe(PROD_ANTHROPIC_URL);
      expect(makeClient({ apiKey: "k" }).baseURL).toBe(PROD_ANTHROPIC_URL); // even if a caller forgets
    } finally { vi.unstubAllEnvs(); }
  });

  it("budget defaults to 2,000,000 and parses DAILY_TOKEN_BUDGET", () => {
    expect(getConfig(env({})).dailyTokenBudget).toBe(2_000_000);
    expect(getConfig(env({ DAILY_TOKEN_BUDGET: "500" })).dailyTokenBudget).toBe(500);
    expect(getConfig(env({ DAILY_TOKEN_BUDGET: "-1" })).dailyTokenBudget).toBe(2_000_000);
  });
});

describe("GET /api/config", () => {
  beforeEach(() => { captureLogs(); setTestEnv(); });
  afterEach(() => { vi.unstubAllEnvs(); vi.restoreAllMocks(); });

  it("returns exactly the two public keys (Rook §5.40)", async () => {
    const res = await handler(req("/api/config", { token: null }), ctx());
    assertSecureHeaders(res);
    expect(res.status).toBe(200);
    const body = await res.json();
    expect(Object.keys(body).sort()).toEqual(["supabaseAnonKey", "supabaseUrl"]);
    expect(JSON.stringify(body)).not.toMatch(/sk-ant|github_pat/);
  });

  it("503 when the Supabase URL is not a real Supabase project (fail closed, §5.36)", async () => {
    setTestEnv({ SUPABASE_URL: "https://evil.example" });
    const res = await handler(req("/api/config", { token: null }), ctx());
    assertSecureHeaders(res);
    expect(res.status).toBe(503);
    expect(await res.json()).toEqual({ error: { code: "not_configured", message: expect.any(String) } });
  });

  it("405 for POST and OPTIONS", async () => {
    for (const method of ["POST", "OPTIONS"]) {
      const res = await handler(req("/api/config", { method, token: null, origin: null }), ctx());
      assertSecureHeaders(res);
      expect(res.status).toBe(405);
      expect(res.headers.get("allow")).toBe("GET");
    }
  });
});

describe("Atlas: a custom domain in SUPABASE_URL fails closed at the handler, not only in getConfig", () => {
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it("SUPABASE_URL=https://auth.example.com (+ matching SUPABASE_CUSTOM_DOMAIN) → a super_admin endpoint answers 503 not_configured, no upstream calls", async () => {
    const logs = captureLogs();
    resetBlobs();
    const fakes = installFakes();
    setTestEnv({ SUPABASE_URL: "https://auth.example.com", SUPABASE_CUSTOM_DOMAIN: "https://auth.example.com" });
    const id = "p_AAAAAAAAAAAAAAAAAAAAAA";
    const res = await approveHandler(req(`/api/proposals/${id}/approve`, { method: "POST" }), ctx({ id }));
    assertSecureHeaders(res);
    expect(res.status).toBe(503);
    expect((await res.json()).error.code).toBe("not_configured");
    expect(fakes.calls.supabase).toBe(0);
    expect(fakes.calls.github).toHaveLength(0);
    expect(logs.join("\n")).toContain("must be the project URL");
  });
});

describe("Rook T20: a non-production deploy can never commit to the production branch", () => {
  let logs: string[];
  beforeEach(() => { logs = captureLogs(); });
  afterEach(() => { vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });
  const gh = { GITHUB_TOKEN: "github_pat_T20_SECRET", GITHUB_REPO: "owner/repo" };
  const cases: [string, string | undefined, string, boolean][] = [
    ["production + main", "production", "main", true],
    ["deploy-preview + main", "deploy-preview", "main", false],
    ["branch-deploy + main", "branch-deploy", "main", false],
    ["deploy-preview + console-preview", "deploy-preview", "console-preview", true],
    ["unknown context + main (production must keep working)", undefined, "main", true],
  ];
  it.each(cases)("%s", (_n, context, branch, allowed) => {
    const cfg = getConfig(env({ ...gh, GITHUB_BRANCH: branch, ...(context ? { CONTEXT: context } : {}) }));
    expect(githubCfg(cfg, "proposal-approve") !== null).toBe(allowed);
    if (!allowed) {
      const line = logs.find((l) => l.includes("preview_targets_production_branch"))!;
      expect(JSON.parse(line)).toMatchObject({ fn: "proposal-approve", context, branch });
      expect(line).not.toContain("github_pat_T20_SECRET");
    }
  });

  // Rook R1: with ALLOW_TEST_OVERRIDES wrongly set on a preview, only a loopback mock GitHub is exempt.
  const flagged = (apiUrl: string, branch = "main") =>
    getConfig(env({ ...gh, GITHUB_BRANCH: branch, CONTEXT: "deploy-preview", ALLOW_TEST_OVERRIDES: "1", GITHUB_API_URL: apiUrl }));
  it.each(["https://API.GITHUB.COM", "https://api.github.com:443", "https://api.github.com.", "https://api.github.com/", "https://evil.example"])(
    "R1: preview + main + flag + %s (reaches a real host) → blocked",
    (apiUrl) => {
      expect(githubCfg(flagged(apiUrl))).toBeNull();
    },
  );
  it.each(["http://localhost:9999/github", "http://127.0.0.1:9996/github", "http://[::1]:9996/github"])(
    "R1: preview + main + flag + loopback mock %s → allowed",
    (apiUrl) => {
      expect(githubCfg(flagged(apiUrl))).not.toBeNull();
    },
  );
  it.each(["Main", "MAIN"])("R1: the branch compares case-insensitively (%s on a preview → blocked)", (branch) => {
    expect(githubCfg(getConfig(env({ ...gh, GITHUB_BRANCH: branch, CONTEXT: "deploy-preview" })))).toBeNull();
    expect(githubCfg(getConfig(env({ ...gh, GITHUB_BRANCH: branch, CONTEXT: "production" })))).not.toBeNull();
  });

  it("context.deploy.context wins over env CONTEXT", () => {
    expect(githubCfg(getConfig(env({ ...gh, GITHUB_BRANCH: "main", CONTEXT: "production" }), { deploy: { context: "deploy-preview" } }))).toBeNull();
  });

  it("deploy-preview + main: approve answers 503 before any GitHub call", async () => {
    resetBlobs();
    const fakes = installFakes();
    setTestEnv({ GITHUB_BRANCH: "main" });
    const id = "p_AAAAAAAAAAAAAAAAAAAAAA";
    const res = await approveHandler(req(`/api/proposals/${id}/approve`, { method: "POST" }), ctx({ id }));
    assertSecureHeaders(res);
    expect(res.status).toBe(503);
    expect((await res.json()).error.code).toBe("not_configured");
    expect(fakes.calls.github).toHaveLength(0);
  });
});
