import { test } from "node:test";
import assert from "node:assert/strict";
import { makeHandler, config } from "./auth-login.mts";
import { hashPassword } from "../../security-expert/examples/password-hash.mts";

const ORIGIN = "https://solo-journal.example";
const deps = async () => ({ store: new Map(), adminHash: await hashPassword("owner long passphrase"), sessionSecret: "s".repeat(32), siteOrigin: ORIGIN });
const post = (body: unknown, origin = ORIGIN) =>
  new Request(`${ORIGIN}/api/auth/login`, { method: "POST", headers: { origin, "content-type": "application/json" }, body: JSON.stringify(body) });

test("config: path, POST only, rate limited", () => {
  assert.equal(config.path, "/api/auth/login");
  assert.deepEqual(config.rateLimit, { windowLimit: 5, windowSize: 60, aggregateBy: ["ip", "domain"] });
});

test("correct password → 200, __Host- cookie, CSRF token, no-store", async () => {
  const d = await deps();
  const res = await makeHandler(d)(post({ password: "owner long passphrase" }));
  assert.equal(res.status, 200);
  assert.match(res.headers.get("set-cookie")!, /^__Host-sj_admin=.+HttpOnly; Secure; SameSite=Strict/);
  assert.equal(res.headers.get("cache-control"), "no-store");
  assert.ok((await res.json()).csrfToken);
  assert.equal(d.store.size, 1);
});

test("wrong password → generic 401, no cookie, no session", async () => {
  const d = await deps();
  const res = await makeHandler(d)(post({ password: "nope nope nope" }));
  assert.equal(res.status, 401);
  assert.equal(res.headers.get("set-cookie"), null);
  assert.equal(d.store.size, 0);
});

test("cross-site origin and malformed bodies are refused", async () => {
  const h = makeHandler(await deps());
  assert.equal((await h(post({ password: "x" }, "https://evil.example"))).status, 403);
  assert.equal((await h(post({ password: 123 }))).status, 400);
  assert.equal((await h(new Request(`${ORIGIN}/api/auth/login`, { method: "GET" }))).status, 405);
});
