import { test } from "node:test";
import assert from "node:assert/strict";
import { createSession, readSession, checkStateChange, logout, type Store } from "./session-and-csrf.mts";

const SECRET = "test-secret-32-bytes-xxxxxxxxxxxxxxx";
const ORIGIN = "https://solo-journal.example";

test("cookie has the OWASP attributes", () => {
  const { cookie } = createSession(new Map(), SECRET);
  assert.match(cookie, /^__Host-sj_admin=/);
  for (const attr of ["Path=/", "HttpOnly", "Secure", "SameSite=Strict"]) assert.ok(cookie.includes(attr), attr);
  assert.ok(!/Domain=/i.test(cookie), "__Host- cookies must not set Domain");
});

test("valid cookie reads back; tampered or unknown ids do not", () => {
  const store: Store = new Map();
  const { id, cookie } = createSession(store, SECRET);
  const header = cookie.split(";")[0];
  assert.equal(readSession(store, SECRET, header), id);
  assert.equal(readSession(store, SECRET, header.replace(/.$/, "x")), null);
  assert.equal(readSession(store, "other-secret", header), null);
});

test("idle and absolute timeouts are enforced server-side", () => {
  const store: Store = new Map();
  const t0 = 1_000_000;
  const { cookie } = createSession(store, SECRET, t0);
  const header = cookie.split(";")[0];
  assert.equal(readSession(store, SECRET, header, t0 + 31 * 60 * 1000), null, "idle timeout");
  const s2 = createSession(store, SECRET, t0);
  const h2 = s2.cookie.split(";")[0];
  let t = t0;
  for (let i = 0; i < 18; i++) { t += 25 * 60 * 1000; assert.equal(readSession(store, SECRET, h2, t), s2.id); } // active, 7.5 h
  assert.equal(readSession(store, SECRET, h2, t0 + 8 * 60 * 60 * 1000 + 1), null, "absolute timeout despite activity");
});

test("logout invalidates on the server", () => {
  const store: Store = new Map();
  const { id, cookie } = createSession(store, SECRET);
  logout(store, id);
  assert.equal(readSession(store, SECRET, cookie.split(";")[0]), null);
});

test("CSRF: needs same Origin and the session-bound token", () => {
  const store: Store = new Map();
  const { id, csrfToken } = createSession(store, SECRET);
  const good = new Request(`${ORIGIN}/api/x`, { method: "POST", headers: { origin: ORIGIN, "sec-fetch-site": "same-origin", "x-csrf-token": csrfToken } });
  assert.equal(checkStateChange(good, ORIGIN, id, SECRET), true);
  const evil = new Request(`${ORIGIN}/api/x`, { method: "POST", headers: { origin: "https://evil.example", "x-csrf-token": csrfToken } });
  assert.equal(checkStateChange(evil, ORIGIN, id, SECRET), false);
  const other = createSession(store, SECRET);
  const wrongToken = new Request(`${ORIGIN}/api/x`, { method: "POST", headers: { origin: ORIGIN, "x-csrf-token": other.csrfToken } });
  assert.equal(checkStateChange(wrongToken, ORIGIN, id, SECRET), false, "token bound to another session");
});
