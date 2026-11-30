// Security tests through the browser stack and the request fixture (docs/security/console-threat-model.md §5).
// All traffic goes to the local stack and its mocks. No real Claude or GitHub call is possible.
import { test, expect, type APIResponse } from "@playwright/test";
import { execFileSync } from "node:child_process";
import fs from "node:fs";
import path from "node:path";
import {
  MEMBER, OWNER, SITE,
  accessTokenFor, bearer, createProposalViaApi, githubCommits, resetMock, sameOrigin,
} from "./helpers";

const NETLIFY_CSP = /Content-Security-Policy\s*=\s*"([^"]+)"/.exec(fs.readFileSync("netlify.toml", "utf8"))![1];

test.beforeEach(async ({ request }) => {
  await resetMock(request);
});

/** Every /api response must carry these, whatever its status (threat model test 38) and no CORS headers (test 15). */
function expectApiHeaders(res: APIResponse, label: string) {
  const h = res.headers();
  expect(h["cache-control"], `${label} cache-control`).toBe("no-store");
  expect(h["x-content-type-options"], `${label} nosniff`).toBe("nosniff");
  expect(h["content-security-policy"], `${label} CSP`).toContain("frame-ancestors 'none'");
  expect(Object.keys(h).filter((k) => k.startsWith("access-control-")), `${label} CORS headers`).toEqual([]);
}

test.describe("authentication and role", () => {
  const protectedCalls: Array<{ name: string; method: "GET" | "POST"; path: string }> = [
    { name: "list agents", method: "GET", path: "/api/agents" },
    { name: "get a proposal", method: "GET", path: "/api/proposals/p_unknown" },
    { name: "approve", method: "POST", path: "/api/proposals/p_unknown/approve" },
    { name: "reject", method: "POST", path: "/api/proposals/p_unknown/reject" },
    { name: "chat", method: "POST", path: "/api/agent-chat" },
  ];

  for (const call of protectedCalls) {
    test(`${call.name}: no token gives 401 with WWW-Authenticate: Bearer`, async ({ request }) => {
      const res = await request.fetch(`${SITE}${call.path}`, { method: call.method, headers: { ...sameOrigin, "content-type": "application/json" }, data: call.method === "POST" ? "{}" : undefined });
      expect(res.status()).toBe(401);
      expect(res.headers()["www-authenticate"]).toBe("Bearer");
      expectApiHeaders(res, call.name);
    });

    test(`${call.name}: the member's token gives 403`, async ({ request }) => {
      const token = await accessTokenFor(request, MEMBER);
      const res = await request.fetch(`${SITE}${call.path}`, { method: call.method, headers: { ...bearer(token), ...sameOrigin, "content-type": "application/json" }, data: call.method === "POST" ? "{}" : undefined });
      expect(res.status()).toBe(403);
      expectApiHeaders(res, call.name);
    });
  }

  test("malformed credentials give 401: Basic auth, junk bearer, a 5000-character bearer", async ({ request }) => {
    for (const authorization of ["Basic b3duZXI6cGFzcw==", "Bearer not-a-real-token", `Bearer ${"a".repeat(5000)}`, "Bearer"]) {
      const res = await request.get(`${SITE}/api/agents`, { headers: { authorization } });
      expect(res.status(), authorization.slice(0, 20)).toBe(401);
    }
  });

  test("a forged JWT that claims super_admin but has a bad signature gives 401 (threat model tests 5, 9)", async ({ request }) => {
    const b64 = (o: object) => Buffer.from(JSON.stringify(o)).toString("base64url");
    const now = Math.floor(Date.now() / 1000);
    const claims = { sub: "00000000-0000-4000-8000-000000000001", role: "super_admin", app_metadata: { role: "super_admin" }, aud: "authenticated", iss: `${SITE}/supabase/auth/v1`, exp: now + 3600 };
    const forged = `${b64({ alg: "HS256", typ: "JWT" })}.${b64(claims)}.${Buffer.from("not-the-signature").toString("base64url")}`;
    const expired = `${b64({ alg: "HS256", typ: "JWT" })}.${b64({ ...claims, exp: now - 60 })}.${Buffer.from("x").toString("base64url")}`;
    for (const [name, token] of [["forged signature", forged], ["expired", expired]]) {
      const res = await request.get(`${SITE}/api/agents`, { headers: bearer(token) });
      expect(res.status(), name).toBe(401);
    }
  });

  test("a token in the query string or a cookie is not accepted", async ({ request }) => {
    const token = await accessTokenFor(request, OWNER);
    expect((await request.get(`${SITE}/api/agents?access_token=${token}`)).status()).toBe(401);
    expect((await request.get(`${SITE}/api/agents`, { headers: { cookie: `sb-access-token=${token}; token=${token}` } })).status()).toBe(401);
  });

  test("the owner's token gives 200 and the agent list, with the same security headers", async ({ request }) => {
    const token = await accessTokenFor(request, OWNER);
    const res = await request.get(`${SITE}/api/agents`, { headers: bearer(token) });
    expect(res.status()).toBe(200);
    expectApiHeaders(res, "agents 200");
    expect(await res.json()).toHaveLength(18);
  });

  test("wrong method gives 405, OPTIONS gives 405 and never a CORS allow header", async ({ request }) => {
    const token = await accessTokenFor(request, OWNER);
    const wrong = await request.post(`${SITE}/api/agents`, { headers: { ...bearer(token), ...sameOrigin, "content-type": "application/json" }, data: "{}" });
    expect(wrong.status()).toBe(405);
    const wrong2 = await request.get(`${SITE}/api/agent-chat`, { headers: bearer(token) });
    expect(wrong2.status()).toBe(405);
    for (const p of ["/api/agents", "/api/agent-chat", "/api/proposals/p_x/approve"]) {
      const res = await request.fetch(`${SITE}${p}`, { method: "OPTIONS", headers: { origin: "https://evil.example", "access-control-request-method": "POST" } });
      expect(res.status(), `OPTIONS ${p}`).toBe(405);
      expectApiHeaders(res, `OPTIONS ${p}`);
    }
  });

  test("/api/config returns exactly the two public keys and nothing else", async ({ request }) => {
    const res = await request.get(`${SITE}/api/config`);
    expect(res.status()).toBe(200);
    expectApiHeaders(res, "config");
    const body = await res.json();
    expect(Object.keys(body).sort()).toEqual(["supabaseAnonKey", "supabaseUrl"]);
    expect(JSON.stringify(body)).not.toMatch(/service_role|sb_secret_|sk-ant-|github_pat_|ghp_/);
  });
});

test.describe("approve is guarded before it does anything", () => {
  test("a foreign Origin, a missing Origin, and Sec-Fetch-Site: cross-site all give 403 and commit nothing", async ({ request }) => {
    const token = await accessTokenFor(request, OWNER);
    const id = await createProposalViaApi(request, token);
    const url = `${SITE}/api/proposals/${id}/approve`;
    const attempts: Array<[string, Record<string, string>]> = [
      ["foreign Origin", { ...bearer(token), origin: "https://evil.example" }],
      ["no Origin", { ...bearer(token) }],
      ["cross-site fetch metadata", { ...bearer(token), ...sameOrigin, "sec-fetch-site": "cross-site" }],
      ["Origin of the mock port", { ...bearer(token), origin: "http://localhost:9999" }],
    ];
    for (const [name, headers] of attempts) {
      const res = await request.post(url, { headers });
      expect(res.status(), name).toBe(403);
      expectApiHeaders(res, name);
    }
    expect(await githubCommits(request), "no commit from a refused approve").toHaveLength(0);
    const still = await request.get(`${SITE}/api/proposals/${id}`, { headers: bearer(token) });
    expect((await still.json()).status).toBe("pending");
  });

  test("approve ignores a body that carries file contents: the commit uses the stored proposal", async ({ request }) => {
    const token = await accessTokenFor(request, OWNER);
    const id = await createProposalViaApi(request, token);
    const res = await request.post(`${SITE}/api/proposals/${id}/approve`, {
      headers: { ...bearer(token), ...sameOrigin, "content-type": "application/json" },
      data: { files: [{ path: "netlify/functions/agent-chat.mts", content: "pwned" }] },
    });
    expect(res.status()).toBe(200);
    expect((await res.json()).status).toBe("committed");
    const commits = await githubCommits(request);
    expect(commits).toHaveLength(1);
    for (const c of commits) {
      expect(JSON.stringify(c.files)).not.toContain("netlify/");
      expect(JSON.stringify(c.files)).toContain("content/blog/one-next-step-per-page.md");
    }
  });

  test("proposal ids that are not ids are refused (../ and odd characters)", async ({ request }) => {
    const token = await accessTokenFor(request, OWNER);
    for (const bad of ["..%2F..%2Fetc%2Fpasswd", "p_%00", "x".repeat(300)]) {
      const res = await request.get(`${SITE}/api/proposals/${bad}`, { headers: bearer(token) });
      expect([400, 404], `id ${bad.slice(0, 20)}`).toContain(res.status());
    }
  });
});

test.describe("headers on static pages", () => {
  for (const route of ["/", "/library/", "/agents/", "/guide/"]) {
    test(`${route} has the CSP from netlify.toml, nosniff and no unsafe-eval`, async ({ request }) => {
      const res = await request.get(route);
      const h = res.headers();
      expect(h["content-security-policy"]).toBe(NETLIFY_CSP);
      expect(h["content-security-policy"].split(/[\s;]+/)).not.toContain("'unsafe-eval'"); // 'wasm-unsafe-eval' is allowed and is a different token
      expect(h["content-security-policy"]).toContain("frame-ancestors 'none'");
      expect(h["content-security-policy"]).toMatch(/connect-src 'self' https:\/\/\*\.supabase\.co(;|$)/);
      expect(h["x-content-type-options"]).toBe("nosniff");
    });
  }
});

test.describe("secrets", () => {
  test("npm run scan:secrets passes on dist/", async () => {
    const out = execFileSync("npm", ["run", "scan:secrets"], { encoding: "utf8" });
    expect(out).toMatch(/ok: \d+ files, no secrets found/);
  });

  test("dist/ holds no Claude key, GitHub token or Supabase secret value", async () => {
    const hits: string[] = [];
    const bad = [/sk-ant-[A-Za-z0-9_-]{8,}/, /github_pat_[A-Za-z0-9_]{20,}/, /ghp_[A-Za-z0-9]{20,}/, /sb_secret_[A-Za-z0-9_-]{8,}/, /eyJ[A-Za-z0-9_-]{10,}\.eyJ[A-Za-z0-9_-]{10,}\.[A-Za-z0-9_-]{10,}/];
    const walk = (dir: string) => {
      for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
        const p = path.join(dir, e.name);
        if (e.isDirectory()) walk(p);
        else if (/\.(html|js|mjs|css|json|webmanifest|txt|xml|map)$/.test(e.name)) {
          const text = fs.readFileSync(p, "utf8");
          for (const re of bad) if (re.test(text)) hits.push(`${p}: ${re}`);
        }
      }
    };
    expect(fs.existsSync("dist"), "dist/ exists (run npm run build)").toBe(true);
    walk("dist");
    expect(hits).toEqual([]);
  });
});
