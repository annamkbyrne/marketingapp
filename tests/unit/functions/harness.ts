// In-process fakes for Supabase Auth, the Claude Messages API and GitHub, behind one stubbed global fetch.
// Tests run the PRODUCTION config path (no ALLOW_TEST_OVERRIDES): requests go to the real hostnames, and this
// fetch answers them. Nothing touches the network. Any unexpected host fails the test loudly.
import { createHash } from "node:crypto";
import { vi } from "vitest";
import type { Context } from "@netlify/functions";

export const SUPA = "https://abcdefghijklmnopqrst.supabase.co";
export const ORIGIN = "https://solo.example";
export const TEST_EMAIL = "owner-secret-email@example.test";
export const TEST_API_KEY = "sk-ant-test-NOT-A-REAL-KEY-123";
export const TEST_GH_TOKEN = "github_pat_TEST_NOT_REAL_456";

export function jwt(payload: Record<string, unknown>): string {
  const b = (o: unknown) => Buffer.from(JSON.stringify(o)).toString("base64url");
  return `${b({ alg: "ES256", typ: "JWT" })}.${b(payload)}.c2lnbmF0dXJlLW5vdC1jaGVja2Vk`;
}
export const validPayload = (over: Record<string, unknown> = {}) => ({ iss: `${SUPA}/auth/v1`, exp: Math.floor(Date.now() / 1000) + 600, sub: "user-1", ...over });
/** The tokens the fake Supabase knows. */
export const TOKENS = {
  owner: jwt(validPayload({ sub: "owner-1", n: 1 })),
  member: jwt(validPayload({ sub: "member-1", n: 2 })),
  metaSpoof: jwt(validPayload({ sub: "spoof-1", n: 3 })),
  claimSpoof: jwt(validPayload({ sub: "spoof-2", role: "super_admin", n: 4 })),
  wrongCase: jwt(validPayload({ sub: "spoof-3", n: 5 })),
  trailingSpace: jwt(validPayload({ sub: "spoof-4", n: 6 })),
  arrayRole: jwt(validPayload({ sub: "spoof-5", n: 7 })),
  revoked: jwt(validPayload({ sub: "gone", n: 8 })),
  supabaseDown: jwt(validPayload({ sub: "down", n: 9 })),
  expired: jwt(validPayload({ exp: Math.floor(Date.now() / 1000) - 10 })),
  otherIss: jwt(validPayload({ iss: "https://zzzzzzzzzzzzzzzzzzzz.supabase.co/auth/v1" })),
};

const USERS: Record<string, unknown> = {
  [TOKENS.owner]: { id: "owner-1", email: TEST_EMAIL, app_metadata: { role: "super_admin" }, user_metadata: {} },
  [TOKENS.member]: { id: "member-1", email: "m@example.test", app_metadata: {}, user_metadata: {} },
  [TOKENS.metaSpoof]: { id: "spoof-1", app_metadata: {}, user_metadata: { role: "super_admin" } },
  [TOKENS.claimSpoof]: { id: "spoof-2", app_metadata: {}, role: "super_admin" },
  [TOKENS.wrongCase]: { id: "spoof-3", app_metadata: { role: "Super_Admin" } },
  [TOKENS.trailingSpace]: { id: "spoof-4", app_metadata: { role: "super_admin " } },
  [TOKENS.arrayRole]: { id: "spoof-5", app_metadata: { role: ["super_admin"] } },
};

export const gitBlobSha = (text: string) => createHash("sha1").update(`blob ${Buffer.byteLength(text)}\0`).update(text).digest("hex");

// ---------------------------------------------------------------- fake Claude (SSE in the documented order)

type Block = { type: "text"; text: string } | { type: "tool_use"; id: string; name: string; input: unknown };
export function claudeSse(blocks: Block[], stop_reason: string, usage = { input_tokens: 100, output_tokens: 20 }): string {
  const ev = (type: string, data: object) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
  let out = ev("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: usage.input_tokens, output_tokens: 1 } } });
  blocks.forEach((b, index) => {
    if (b.type === "text") {
      out += ev("content_block_start", { index, content_block: { type: "text", text: "" } });
      out += ev("content_block_delta", { index, delta: { type: "text_delta", text: b.text } });
    } else {
      out += ev("content_block_start", { index, content_block: { type: "tool_use", id: b.id, name: b.name, input: {} } });
      out += ev("content_block_delta", { index, delta: { type: "input_json_delta", partial_json: JSON.stringify(b.input) } });
    }
    out += ev("content_block_stop", { index });
  });
  out += ev("message_delta", { delta: { stop_reason, stop_sequence: null }, usage: { output_tokens: usage.output_tokens } });
  out += ev("message_stop", {});
  return out;
}

export type Fakes = ReturnType<typeof installFakes>;

export function installFakes(opts: { files?: Record<string, string> } = {}) {
  const calls = { supabase: 0, anthropic: [] as any[], github: [] as { method: string; path: string; body?: any }[] };
  const claudeScript: (string | ((init: RequestInit) => Promise<Response>))[] = [];
  const files: Record<string, string> = { ...(opts.files ?? {}) };
  let head = "c".repeat(40);
  let commitN = 0;
  const parents = new Map<string, string>();
  // Like GitHub: a tree's entries become the files once its commit is fast-forwarded onto main.
  let lastTree: { path: string; content?: string; sha?: null }[] = [];
  const commitTrees = new Map<string, typeof lastTree>();
  const gh = { moveMainBeforePatch: false, failGetsWith: 0 as number, failTreesWith: 0 as number };

  const jsonRes = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });

  const fetchFn = vi.fn(async (input: string | URL | Request, init: RequestInit = {}): Promise<Response> => {
    const url = new URL(typeof input === "string" ? input : input instanceof URL ? input.href : input.url);
    const method = (init.method ?? "GET").toUpperCase();
    const headers = new Headers(init.headers);

    if (url.origin === SUPA) {
      calls.supabase++;
      const token = (headers.get("authorization") ?? "").replace(/^Bearer /, "");
      if (token === TOKENS.supabaseDown) throw new TypeError("fetch failed: ECONNREFUSED");
      const user = USERS[token];
      return user ? jsonRes(user) : jsonRes({ code: 401, error_code: "bad_jwt", msg: "invalid JWT" }, 401);
    }

    if (url.origin === "https://api.anthropic.com") {
      const body = JSON.parse(String(init.body));
      calls.anthropic.push({ body, signal: init.signal, headers });
      const next = claudeScript.shift();
      if (next === undefined) return jsonRes({ type: "error", error: { type: "api_error", message: "script exhausted" } }, 500);
      if (typeof next === "function") return next(init);
      return new Response(next, { status: 200, headers: { "content-type": "text/event-stream" } });
    }

    if (url.origin === "https://api.github.com") {
      const path = url.pathname.replace(/^\/repos\/owner\/repo/, "");
      const body = init.body ? JSON.parse(String(init.body)) : undefined;
      calls.github.push({ method, path: path + url.search, body });
      if (gh.failGetsWith && method === "GET") return jsonRes({ message: "boom" }, gh.failGetsWith);
      if (method === "GET" && /^\/git\/ref\/heads\/[A-Za-z0-9._-]+$/.test(path)) return jsonRes({ object: { sha: head } });
      if (method === "GET" && path.startsWith("/git/commits/")) return jsonRes({ sha: head, tree: { sha: "t".repeat(40) } });
      if (method === "GET" && path.startsWith("/git/trees/"))
        return jsonRes({ tree: Object.keys(files).map((p) => ({ path: p, type: "blob" })) });
      if (method === "GET" && path.startsWith("/contents/")) {
        const p = decodeURIComponent(path.slice("/contents/".length));
        if (!(p in files)) return jsonRes({ message: "Not Found" }, 404);
        return jsonRes({ type: "file", sha: gitBlobSha(files[p]), size: Buffer.byteLength(files[p]), encoding: "base64", content: Buffer.from(files[p]).toString("base64") });
      }
      if (method === "POST" && path === "/git/trees") lastTree = body.tree ?? [];
      if (method === "POST" && path === "/git/trees") return gh.failTreesWith ? jsonRes({ message: "refused" }, gh.failTreesWith) : jsonRes({ sha: "e".repeat(40) }, 201);
      if (method === "POST" && path === "/git/commits") {
        const sha = `${++commitN}`.padStart(40, "d");
        parents.set(sha, body.parents?.[0]);
        commitTrees.set(sha, lastTree);
        return jsonRes({ sha }, 201);
      }
      if (method === "PATCH" && /^\/git\/refs\/heads\/[A-Za-z0-9._-]+$/.test(path)) {
        // Fast-forward only: the new commit's parent must be the current head (as GitHub with force:false).
        if (gh.moveMainBeforePatch || body.force !== false || parents.get(body.sha) !== head)
          return jsonRes({ message: "Update is not a fast forward" }, 422);
        head = body.sha;
        for (const e of commitTrees.get(head) ?? []) {
          if (e.sha === null) delete files[e.path];
          else if (typeof e.content === "string") files[e.path] = e.content;
        }
        return jsonRes({ object: { sha: head } });
      }
      return jsonRes({ message: "unexpected" }, 500);
    }

    throw new Error(`Unexpected network call in a unit test: ${url.origin}`);
  });

  vi.stubGlobal("fetch", fetchFn);
  return {
    fetchFn, calls, claudeScript, files, gh,
    head: () => head,
    setHead: (s: string) => { head = s; },
    refUpdates: () => calls.github.filter((c) => c.method === "PATCH"),
  };
}

// ---------------------------------------------------------------- env, requests, context, logs

export function setTestEnv(over: Record<string, string | undefined> = {}) {
  const base: Record<string, string | undefined> = {
    SUPABASE_URL: SUPA,
    SUPABASE_ANON_KEY: "anon-public-key",
    ANTHROPIC_API_KEY: TEST_API_KEY,
    GITHUB_TOKEN: TEST_GH_TOKEN,
    GITHUB_REPO: "owner/repo",
    // Rook T20: previews write console-preview; deploy-preview + main is refused by githubCfg().
    GITHUB_BRANCH: "console-preview",
    CONTEXT: "deploy-preview",
    ALLOW_TEST_OVERRIDES: undefined,
    ANTHROPIC_BASE_URL: undefined,
    GITHUB_API_URL: undefined,
    DAILY_TOKEN_BUDGET: undefined,
    CONSOLE_OWNER_IDS: undefined,
    SUPABASE_CUSTOM_DOMAIN: undefined,
    ...over,
  };
  for (const [k, v] of Object.entries(base)) {
    if (v === undefined) vi.stubEnv(k, undefined as unknown as string);
    else vi.stubEnv(k, v);
  }
}

export function ctx(params: Record<string, string> = {}, deployContext = "deploy-preview"): Context {
  return { params, requestId: "req-test", deploy: { context: deployContext }, ip: "127.0.0.1" } as unknown as Context;
}

export function req(path: string, init: { method?: string; token?: string | null; origin?: string | null; body?: string; headers?: Record<string, string> } = {}): Request {
  const method = init.method ?? "GET";
  const h: Record<string, string> = { ...(init.headers ?? {}) };
  const token = init.token === undefined ? TOKENS.owner : init.token;
  if (token) h.authorization = `Bearer ${token}`;
  const origin = init.origin === undefined ? (method === "POST" ? ORIGIN : null) : init.origin;
  if (origin) h.origin = origin;
  if (init.body !== undefined && !h["content-type"]) h["content-type"] = "application/json";
  return new Request(`${ORIGIN}${path}`, { method, headers: h, body: init.body });
}

export function captureLogs() {
  const lines: string[] = [];
  vi.spyOn(console, "log").mockImplementation((...a: unknown[]) => { lines.push(a.map(String).join(" ")); });
  vi.spyOn(console, "error").mockImplementation((...a: unknown[]) => { lines.push(a.map(String).join(" ")); });
  vi.spyOn(console, "warn").mockImplementation((...a: unknown[]) => { lines.push(a.map(String).join(" ")); });
  return lines;
}

export async function readSse(res: Response): Promise<{ event: string; data: any }[]> {
  const text = await res.text();
  return text.split("\n\n").filter(Boolean).map((block) => {
    let event = "message", data = "";
    for (const line of block.split("\n")) {
      if (line.startsWith("event: ")) event = line.slice(7);
      else if (line.startsWith("data: ")) data += line.slice(6);
    }
    return { event, data: JSON.parse(data) };
  });
}

export function resetBlobs() {
  globalThis.__SOLO_BLOBS__ = new Map();
}

/** Every response any test sees goes through this, so headers are checked everywhere (Rook §5.15, §5.38). */
export function assertSecureHeaders(res: Response) {
  const h = res.headers;
  if (h.get("cache-control") !== "no-store") throw new Error(`cache-control missing on ${res.status}`);
  if (h.get("x-content-type-options") !== "nosniff") throw new Error("nosniff missing");
  if (!(h.get("content-security-policy") ?? "").includes("frame-ancestors 'none'")) throw new Error("frame-ancestors missing");
  for (const [k] of h) if (k.startsWith("access-control-")) throw new Error(`CORS header ${k} present`);
}

// ---------------------------------------------------------------- content fixtures

/** A Markdown file whose front matter passes the site's content schema for `folder` (Arlo H1). */
export function validMd(folder: "blog" | "articles" | "trainings" | "resources", slug: string, body = "Body text.\n", extra = ""): string {
  const shared = [
    `title: A useful title for ${slug}`, `slug: ${slug}`,
    "summary: A summary of at least twenty characters for the card.", "outcome: You can do one specific thing.",
    "topics: [pricing]", "level: start", "minutes: 4", "access: public", "published: 2026-12-01",
    'next_step: { label: "Read the next one", href: /library/ }',
    "takeaways:", "  - First takeaway.", "  - Second takeaway.", "  - Third takeaway.",
  ];
  const typed: Record<string, string[]> = {
    blog: ["type: blog", "author: The Solo Journal"],
    articles: ["type: article"],
    trainings: ["type: training", "series: first-offer", "lesson: 1", "action_steps:", "  - Do the first thing."],
    resources: ["type: resource", `file: /files/${slug}.pdf`, "file_type: pdf", "file_size_kb: 120"],
  };
  return `---\n${[...typed[folder], ...shared].join("\n")}${extra ? `\n${extra}` : ""}\n---\n${body}`;
}
