// scripts/mock-services.mjs: fake Claude, GitHub and Supabase Auth on ONE port with path prefixes.
// Owner: netlify-engineer. Used by `npm run dev:local` and reusable by e2e tests (import startMockServices).
//
//   http://localhost:9999/anthropic   -> POST /v1/messages (streaming and non-streaming)
//   http://localhost:9999/github      -> /repos/{owner}/{repo}/git/... and /contents/...
//   http://localhost:9999/supabase    -> /auth/v1/user, /auth/v1/token, /auth/v1/logout
//   http://localhost:9999/__mock/...  -> health, reset, github/commits (test helpers)
//
// Everything is in memory. Nothing here calls the network. No real secrets are involved.
import http from "node:http";
import fs from "node:fs";
import path from "node:path";
import crypto from "node:crypto";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const sha1 = (s) => crypto.createHash("sha1").update(s).digest("hex");
const json = (res, status, body, extra = {}) => {
  res.writeHead(status, { "content-type": "application/json; charset=utf-8", ...extra });
  res.end(JSON.stringify(body));
};
const readBody = async (req) => {
  const chunks = [];
  for await (const c of req) chunks.push(c);
  const text = Buffer.concat(chunks).toString("utf8");
  if (!text) return {};
  try { return JSON.parse(text); } catch { return null; }
};
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

// ====================================================================== Fake Claude (Messages API)

const PROPOSE_PATH = "content/blog/one-next-step-per-page.md";

/** Build the SSE text for one assistant message, in the documented Anthropic event order. */
export function sseEvents({ model, blocks, stopReason, inputTokens = 25, outputTokens = 40 }) {
  const events = [];
  const ev = (type, data) => events.push({ type, data: { type, ...data } });
  ev("message_start", {
    message: { id: `msg_mock_${crypto.randomBytes(4).toString("hex")}`, type: "message", role: "assistant", model, content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: inputTokens, output_tokens: 1 } },
  });
  blocks.forEach((b, index) => {
    if (b.type === "text") {
      ev("content_block_start", { index, content_block: { type: "text", text: "" } });
      for (const piece of b.pieces ?? [b.text]) ev("content_block_delta", { index, delta: { type: "text_delta", text: piece } });
    } else {
      ev("content_block_start", { index, content_block: { type: "tool_use", id: b.id, name: b.name, input: {} } });
      const raw = JSON.stringify(b.input);
      const mid = Math.floor(raw.length / 2);
      for (const part of [raw.slice(0, mid), raw.slice(mid)]) ev("content_block_delta", { index, delta: { type: "input_json_delta", partial_json: part } });
    }
    ev("content_block_stop", { index });
  });
  ev("message_delta", { delta: { stop_reason: stopReason, stop_sequence: null }, usage: { output_tokens: outputTokens } });
  ev("message_stop", {});
  return events;
}

function lastUserText(messages) {
  const last = [...messages].reverse().find((m) => m.role === "user");
  if (!last) return { text: "", isToolResult: false };
  if (typeof last.content === "string") return { text: last.content, isToolResult: false };
  const isToolResult = last.content.some((b) => b.type === "tool_result");
  const text = last.content.filter((b) => b.type === "text").map((b) => b.text).join("\n");
  return { text, isToolResult };
}

function claudePlan(body) {
  const model = typeof body.model === "string" ? body.model : "unknown-model";
  const { text, isToolResult } = lastUserText(Array.isArray(body.messages) ? body.messages : []);
  if (isToolResult) {
    return { model, stopReason: "end_turn", blocks: [{ type: "text", text: "I saved the proposal for your review. Nothing changes until you approve it." }] };
  }
  if (/propose/i.test(text)) {
    let original = "";
    try { original = fs.readFileSync(path.join(ROOT, PROPOSE_PATH), "utf8"); } catch { /* seeded repo may differ */ }
    // Replace ONE body line (so the diff shows one "-" and one "+"); front matter is never touched.
    // Fallback to an appended comment only if the target line is missing (the seeded repo may differ).
    const OLD_LINE = "One message. One next step.";
    const NEW_LINE = "One message. One next step. Name the day you want it done.";
    const content = original.includes(`\n${OLD_LINE}\n`)
      ? original.replace(`\n${OLD_LINE}\n`, `\n${NEW_LINE}\n`)
      : `${original.replace(/\s*$/, "")}\n\n<!-- Proposed by the mock agent: one more small, checkable step. -->\n`;
    return {
      model, stopReason: "tool_use",
      blocks: [
        { type: "text", text: "I will propose a small edit. ", pieces: ["I will propose ", "a small edit. "] },
        { type: "tool_use", id: `toolu_mock_${crypto.randomBytes(4).toString("hex")}`, name: "propose_changes",
          input: { summary: "Mock edit to the one-next-step blog post", files: [{ path: PROPOSE_PATH, action: "update", content }] } },
      ],
    };
  }
  const reply = `Mock reply from ${model}: you said "${text.slice(0, 80)}".`;
  return { model, stopReason: "end_turn", blocks: [{ type: "text", text: reply, pieces: reply.match(/\S+\s*/g) ?? [reply] }] };
}

async function handleAnthropic(req, res, sub, opts) {
  const apiError = (status, type, message) => json(res, status, { type: "error", error: { type, message } }, { "request-id": "req_mock" });
  if (!(req.method === "POST" && sub === "/v1/messages")) return apiError(404, "not_found_error", "Not found");
  if (!req.headers["x-api-key"] && !/^Bearer\s+\S+/i.test(req.headers.authorization ?? "")) return apiError(401, "authentication_error", "invalid x-api-key");
  const body = await readBody(req);
  if (!body || typeof body.model !== "string" || !Array.isArray(body.messages)) return apiError(400, "invalid_request_error", "model and messages are required");
  const plan = claudePlan(body);
  const events = sseEvents(plan);
  if (!body.stream) {
    // Non-streaming: fold the events into one message object.
    const content = plan.blocks.map((b) => b.type === "text" ? { type: "text", text: b.text } : { type: "tool_use", id: b.id, name: b.name, input: b.input });
    return json(res, 200, { id: "msg_mock", type: "message", role: "assistant", model: plan.model, content, stop_reason: plan.stopReason, stop_sequence: null, usage: { input_tokens: 25, output_tokens: 40 } }, { "request-id": "req_mock" });
  }
  res.writeHead(200, { "content-type": "text/event-stream", "cache-control": "no-cache", "request-id": "req_mock" });
  for (const e of events) {
    if (res.destroyed) return;
    res.write(`event: ${e.type}\ndata: ${JSON.stringify(e.data)}\n\n`);
    if (e.type === "content_block_delta") await sleep(opts.streamDelayMs);
  }
  res.end();
}

// ====================================================================== Fake GitHub (Git Data API + contents)

export class FakeRepo {
  constructor(seedDirs = ["content"]) { this.seedDirs = seedDirs; this.reset(); }

  reset() {
    this.blobs = new Map(); //  sha -> Buffer
    this.trees = new Map(); //  sha -> Map(path -> blobSha)   (flat, recursive)
    this.commits = new Map(); // sha -> { sha, tree, parents, message, date }
    this.madeCommits = []; //   commits created through the API after seeding
    const files = new Map();
    for (const dir of this.seedDirs) this.#walk(path.join(ROOT, dir), dir, files);
    const treeSha = this.#storeTree(files);
    const seed = { sha: sha1(`seed:${treeSha}`), tree: treeSha, parents: [], message: "Seed from working tree", date: new Date().toISOString() };
    this.commits.set(seed.sha, seed);
    this.head = seed.sha; // refs/heads/main
    this.seedSha = seed.sha;
  }

  #walk(abs, rel, files) {
    if (!fs.existsSync(abs)) return;
    for (const d of fs.readdirSync(abs, { withFileTypes: true })) {
      const a = path.join(abs, d.name), r = `${rel}/${d.name}`;
      if (d.isDirectory()) this.#walk(a, r, files);
      else if (d.isFile()) files.set(r, this.putBlob(fs.readFileSync(a)));
    }
  }

  putBlob(buf) {
    const b = Buffer.isBuffer(buf) ? buf : Buffer.from(buf, "utf8");
    const sha = sha1(Buffer.concat([Buffer.from(`blob ${b.length}\0`), b])); // same as `git hash-object`
    this.blobs.set(sha, b);
    return sha;
  }

  #storeTree(files) {
    const sha = sha1([...files].sort(([a], [b]) => (a < b ? -1 : 1)).map(([p, s]) => `${p}\0${s}`).join("\n") || "empty");
    this.trees.set(sha, new Map(files));
    return sha;
  }

  createTree(baseTree, entries) {
    const files = new Map(baseTree ? this.trees.get(baseTree) : []);
    for (const e of entries) {
      if (e.sha === null) { files.delete(e.path); continue; }
      files.set(e.path, e.content !== undefined ? this.putBlob(e.content) : e.sha);
    }
    return this.#storeTree(files);
  }

  /** Accepts a branch name, a commit sha or a tree sha; returns a flat tree Map or null. */
  resolveTree(ref) {
    if (ref === "main") ref = this.head;
    const c = this.commits.get(ref);
    return this.trees.get(c ? c.tree : ref) ?? null;
  }
  resolveCommit(ref) { return this.commits.get(ref === "main" ? this.head : ref) ?? null; }

  isAncestor(maybeAncestor, of) {
    const seen = new Set(), stack = [of];
    while (stack.length) {
      const s = stack.pop();
      if (s === maybeAncestor) return true;
      if (seen.has(s)) continue;
      seen.add(s);
      stack.push(...(this.commits.get(s)?.parents ?? []));
    }
    return false;
  }

  changedFiles(commit) {
    const now = this.trees.get(commit.tree), before = commit.parents[0] ? this.trees.get(this.commits.get(commit.parents[0]).tree) : new Map();
    const out = [];
    for (const [p, s] of now) if (!before.has(p)) out.push({ path: p, status: "added" }); else if (before.get(p) !== s) out.push({ path: p, status: "modified" });
    for (const p of before.keys()) if (!now.has(p)) out.push({ path: p, status: "removed" });
    return out;
  }
}

function wrap60(b64) { return b64.replace(/(.{60})/g, "$1\n"); }

async function handleGitHub(req, res, sub, url, repo) {
  const msg = (status, message) => json(res, status, { message, documentation_url: "https://docs.github.com/rest" });
  const auth = /^Bearer\s+\S+$/i.test(req.headers.authorization ?? "");
  if (!auth) return msg(401, "Bad credentials");
  const m = /^\/repos\/([^/]+)\/([^/]+)(\/.*)$/.exec(sub);
  if (!m) return msg(404, "Not Found");
  const rest = m[3];
  const method = req.method;
  let r;

  if (method === "GET" && (r = /^\/git\/ref\/heads\/(.+)$/.exec(rest))) {
    if (r[1] !== "main") return msg(404, "Not Found");
    return json(res, 200, { ref: "refs/heads/main", object: { sha: repo.head, type: "commit" } });
  }
  if (method === "GET" && (r = /^\/git\/commits\/([0-9a-f]+)$/.exec(rest))) {
    const c = repo.commits.get(r[1]);
    if (!c) return msg(404, "Not Found");
    return json(res, 200, { sha: c.sha, tree: { sha: c.tree }, parents: c.parents.map((sha) => ({ sha })), message: c.message, author: { name: "mock", date: c.date } });
  }
  if (method === "GET" && (r = /^\/git\/trees\/([^/]+)$/.exec(rest))) {
    const t = repo.resolveTree(decodeURIComponent(r[1]));
    if (!t) return msg(404, "Not Found");
    const dirs = new Set();
    const entries = [];
    for (const [p, sha] of [...t].sort(([a], [b]) => (a < b ? -1 : 1))) {
      const parts = p.split("/");
      for (let i = 1; i < parts.length; i++) dirs.add(parts.slice(0, i).join("/"));
      entries.push({ path: p, mode: "100644", type: "blob", sha, size: repo.blobs.get(sha)?.length ?? 0 });
    }
    const dirEntries = [...dirs].map((p) => ({ path: p, mode: "040000", type: "tree", sha: sha1(`dir:${p}`) }));
    return json(res, 200, { sha: r[1], tree: [...dirEntries, ...entries].sort((a, b) => (a.path < b.path ? -1 : 1)), truncated: false });
  }
  if (method === "GET" && (r = /^\/contents\/(.+)$/.exec(rest))) {
    const filePath = r[1].split("/").map(decodeURIComponent).join("/");
    const t = repo.resolveTree(url.searchParams.get("ref") || "main");
    if (!t) return msg(404, "No commit found for the ref");
    const blobSha = t.get(filePath);
    if (blobSha) {
      const buf = repo.blobs.get(blobSha);
      return json(res, 200, { type: "file", encoding: "base64", name: path.posix.basename(filePath), path: filePath, sha: blobSha, size: buf.length, content: wrap60(buf.toString("base64")) + "\n" });
    }
    const children = [...t.keys()].filter((p) => p.startsWith(filePath + "/"));
    if (children.length === 0) return msg(404, "Not Found");
    const names = new Set(children.map((p) => p.slice(filePath.length + 1).split("/")[0]));
    return json(res, 200, [...names].map((n) => ({ type: t.has(`${filePath}/${n}`) ? "file" : "dir", name: n, path: `${filePath}/${n}`, sha: t.get(`${filePath}/${n}`) ?? sha1(`dir:${filePath}/${n}`) })));
  }
  if (method === "POST" && rest === "/git/trees") {
    const b = await readBody(req);
    if (!b || !Array.isArray(b.tree)) return msg(422, "Invalid request");
    if (b.base_tree && !repo.trees.has(b.base_tree)) return msg(422, "base_tree not found");
    for (const e of b.tree) if (typeof e.path !== "string" || (e.sha === undefined && typeof e.content !== "string")) return msg(422, "Invalid tree entry");
    return json(res, 201, { sha: repo.createTree(b.base_tree, b.tree), tree: [] });
  }
  if (method === "POST" && rest === "/git/commits") {
    const b = await readBody(req);
    if (!b || typeof b.message !== "string" || !repo.trees.has(b.tree) || !Array.isArray(b.parents) || !b.parents.every((p) => repo.commits.has(p))) return msg(422, "Invalid commit");
    const date = new Date().toISOString();
    const c = { sha: sha1(`${b.tree}\n${b.parents.join(",")}\n${b.message}\n${date}\n${crypto.randomBytes(4).toString("hex")}`), tree: b.tree, parents: b.parents, message: b.message, date };
    repo.commits.set(c.sha, c);
    repo.madeCommits.push(c.sha);
    return json(res, 201, { sha: c.sha, tree: { sha: c.tree }, parents: c.parents.map((sha) => ({ sha })), message: c.message });
  }
  if (method === "PATCH" && (r = /^\/git\/refs\/heads\/(.+)$/.exec(rest))) {
    if (r[1] !== "main") return msg(422, "Reference does not exist");
    const b = await readBody(req);
    if (!b || !repo.commits.has(b.sha)) return msg(422, "Object does not exist");
    if (b.force !== true && !repo.isAncestor(repo.head, b.sha)) return msg(422, "Update is not a fast forward");
    repo.head = b.sha;
    return json(res, 200, { ref: "refs/heads/main", object: { sha: repo.head, type: "commit" } });
  }
  return msg(404, "Not Found");
}

// ====================================================================== Fake Supabase Auth (GoTrue)
// Assumed shapes (from supabase-js 2.x behaviour; verified against the installed client, see
// docs/guides/local-development.md):
//  GET  /auth/v1/user                      -> User object (flat), 401 {code, error_code, msg} for bad tokens
//  POST /auth/v1/token?grant_type=password -> { access_token, token_type, expires_in, expires_at, refresh_token, user }
//  POST /auth/v1/token?grant_type=refresh_token -> same session shape
//  POST /auth/v1/logout                    -> 204

const USERS = {
  "test-super-admin": { id: "00000000-0000-4000-8000-000000000001", email: "owner@example.com", app_metadata: { provider: "email", providers: ["email"], role: "super_admin" } },
  "test-member": { id: "00000000-0000-4000-8000-000000000002", email: "member@example.com", app_metadata: { provider: "email", providers: ["email"] } },
};
const PASSWORD = "correct-horse-battery-staple";

// Access tokens are JWT-shaped (header.payload.signature, base64url, HS256 with a local secret) so the
// functions' token pre-check (_lib/http.ts tokenPrefilter: shape, exp, iss) runs locally too. The literal
// tokens "test-super-admin" and "test-member" still work for old tests.
const JWT_SECRET = "mock-local-hs256-secret-not-a-real-key";
const b64u = (v) => Buffer.from(typeof v === "string" ? v : JSON.stringify(v)).toString("base64url");
const hmac = (data) => crypto.createHmac("sha256", JWT_SECRET).update(data).digest("base64url");
// iss must equal `${SUPABASE_URL}/auth/v1` as the functions see it (dev:local: http://localhost:8888/supabase).
const issuer = () => `${(process.env.SUPABASE_URL || `http://localhost:${process.env.PORT || 8888}/supabase`).replace(/\/+$/, "")}/auth/v1`;

function signJwt(key) {
  const u = USERS[key];
  const iat = Math.floor(Date.now() / 1000);
  const head = b64u({ alg: "HS256", typ: "JWT" });
  const body = b64u({ sub: u.id, email: u.email, iat, exp: iat + 3600, iss: issuer(), aud: "authenticated", role: "authenticated", app_metadata: u.app_metadata });
  return `${head}.${body}.${hmac(`${head}.${body}`)}`;
}

/** Returns the USERS key for a literal test token or a valid, unexpired mock JWT; otherwise null. */
function userKeyFor(token) {
  if (Object.hasOwn(USERS, token)) return token;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const want = Buffer.from(hmac(`${parts[0]}.${parts[1]}`)), got = Buffer.from(parts[2]);
  if (want.length !== got.length || !crypto.timingSafeEqual(want, got)) return null;
  try {
    const claims = JSON.parse(Buffer.from(parts[1], "base64url").toString("utf8"));
    if (typeof claims.exp !== "number" || claims.exp * 1000 <= Date.now()) return null;
    return Object.keys(USERS).find((k) => USERS[k].id === claims.sub) ?? null;
  } catch { return null; }
}

const userObject = (key) => {
  const u = USERS[key];
  const now = "2026-01-01T00:00:00.000Z";
  return { id: u.id, aud: "authenticated", role: "authenticated", email: u.email, email_confirmed_at: now, phone: "", confirmed_at: now, last_sign_in_at: now,
    app_metadata: u.app_metadata, user_metadata: {}, identities: [], created_at: now, updated_at: now, is_anonymous: false };
};
const session = (key) => ({ access_token: signJwt(key), token_type: "bearer", expires_in: 3600, expires_at: Math.floor(Date.now() / 1000) + 3600, refresh_token: `refresh-${key}`, user: userObject(key) });

async function handleSupabase(req, res, sub, url) {
  const authError = (status, error_code, msg) => json(res, status, { code: status, error_code, msg });
  if (req.method === "GET" && sub === "/auth/v1/user") {
    const token = /^Bearer\s+(\S+)$/i.exec(req.headers.authorization ?? "")?.[1];
    if (!token) return authError(401, "no_authorization", "This endpoint requires a Bearer token");
    const key = userKeyFor(token);
    if (!key) return authError(401, "bad_jwt", "invalid JWT: unable to parse or verify signature");
    return json(res, 200, userObject(key));
  }
  if (req.method === "POST" && sub === "/auth/v1/token") {
    const grant = url.searchParams.get("grant_type");
    const body = await readBody(req);
    if (!body) return authError(400, "bad_json", "Could not parse request body as JSON");
    if (grant === "password") {
      const entry = Object.entries(USERS).find(([, u]) => u.email === String(body.email ?? "").toLowerCase());
      if (!entry || body.password !== PASSWORD) return authError(400, "invalid_credentials", "Invalid login credentials");
      return json(res, 200, session(entry[0]));
    }
    if (grant === "refresh_token") {
      const token = String(body.refresh_token ?? "").replace(/^refresh-/, "");
      if (!Object.hasOwn(USERS, token)) return authError(400, "refresh_token_not_found", "Invalid Refresh Token: Refresh Token Not Found");
      return json(res, 200, session(token));
    }
    return authError(400, "validation_failed", "unsupported grant_type");
  }
  if (req.method === "POST" && sub === "/auth/v1/logout") { res.writeHead(204); return res.end(); }
  return authError(404, "not_found", "Not found");
}

// ====================================================================== server

export function startMockServices({ port = Number(process.env.MOCK_PORT || 9999), seedDirs = ["content"], streamDelayMs = 25, quiet = false } = {}) {
  const repo = new FakeRepo(seedDirs);
  const opts = { streamDelayMs };
  const server = http.createServer(async (req, res) => {
    const url = new URL(req.url ?? "/", "http://mock");
    const started = Date.now();
    res.setHeader("access-control-allow-origin", "*");
    res.setHeader("access-control-allow-headers", "authorization, content-type, apikey, x-client-info, x-api-key, x-supabase-api-version");
    res.setHeader("access-control-allow-methods", "GET, POST, PATCH, OPTIONS");
    try {
      if (req.method === "OPTIONS") { res.writeHead(204); res.end(); }
      else if (url.pathname === "/__mock/health") json(res, 200, { ok: true });
      else if (url.pathname === "/__mock/reset" && req.method === "POST") { repo.reset(); json(res, 200, { ok: true, head: repo.head }); }
      else if (url.pathname === "/__mock/github/commits") {
        json(res, 200, { head: repo.head, seed: repo.seedSha, commits: repo.madeCommits.map((s) => repo.commits.get(s)).map((c) => ({ sha: c.sha, parents: c.parents, message: c.message, date: c.date, files: repo.changedFiles(c), onMain: repo.isAncestor(c.sha, repo.head) })) });
      }
      else if (url.pathname.startsWith("/anthropic/")) await handleAnthropic(req, res, url.pathname.slice("/anthropic".length), opts);
      else if (url.pathname.startsWith("/github/")) await handleGitHub(req, res, url.pathname.slice("/github".length), url, repo);
      else if (url.pathname.startsWith("/supabase/")) await handleSupabase(req, res, url.pathname.slice("/supabase".length), url);
      else json(res, 404, { error: "not_found" });
    } catch (e) {
      if (!res.headersSent) json(res, 500, { error: "mock_error" }); else res.end();
      console.error(`[mock] error ${url.pathname}: ${e?.message}`);
    }
    if (!quiet) console.log(`[mock] ${req.method} ${url.pathname} ${res.statusCode} ${Date.now() - started}ms`);
  });
  return new Promise((resolve) => server.listen(port, () => resolve({ server, repo, port: server.address().port, url: `http://localhost:${server.address().port}` })));
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { url } = await startMockServices();
  console.log(`[mock] fake Claude ${url}/anthropic, fake GitHub ${url}/github, fake Supabase ${url}/supabase`);
  for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => process.exit(0));
}
