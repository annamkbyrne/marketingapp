// HISTORICAL: the shipped app uses Supabase Auth (ADR 0002/0003); kept as a reference for the pattern, not for this app.
// Runs the Deno-style edge function under Node (both have Web Crypto, Request, Response).
import { test } from "node:test";
import assert from "node:assert/strict";
(globalThis as any).Netlify = { env: { get: (n: string) => (n === "SESSION_SECRET" ? "edge-secret-for-tests" : undefined) } };
const { default: memberGate, sign } = await import("./member-gate.ts");

const req = new Request("https://solo-journal.example/library/pricing/");
const ctx = (cookie?: string) => ({ cookies: { get: (n: string) => (n === "sj_member" ? cookie : undefined) } });

test("valid member cookie continues the request chain", async () => {
  const exp = String(Date.now() + 60_000);
  assert.equal(await memberGate(req, ctx(`${exp}.${await sign("edge-secret-for-tests", exp)}`)), undefined);
});

test("missing cookie redirects to /login/ with next=", async () => {
  const res = (await memberGate(req, ctx()))!;
  assert.equal(res.status, 302);
  assert.equal(res.headers.get("location"), "https://solo-journal.example/login/?next=%2Flibrary%2Fpricing%2F");
});

test("forged, wrong-secret and expired cookies are refused", async () => {
  const exp = String(Date.now() + 60_000);
  assert.equal((await memberGate(req, ctx(`${exp}.forged`)))!.status, 302);
  assert.equal((await memberGate(req, ctx(`${exp}.${await sign("other-secret", exp)}`)))!.status, 302);
  const past = String(Date.now() - 1);
  assert.equal((await memberGate(req, ctx(`${past}.${await sign("edge-secret-for-tests", past)}`)))!.status, 302);
});
