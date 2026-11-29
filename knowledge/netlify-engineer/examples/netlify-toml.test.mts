// Proves the example netlify.toml parses and follows our rules.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parse } from "smol-toml";

const raw = readFileSync(new URL("./netlify.toml", import.meta.url), "utf8");
const cfg = parse(raw) as any;

test("build, publish and functions settings", () => {
  assert.equal(cfg.build.publish, "dist");
  assert.equal(cfg.functions.directory, "netlify/functions");
  assert.ok(cfg.functions.included_files.includes(".claude/agents/**"));
});

test("member gate covers every members-only path", () => {
  const gated = cfg.edge_functions.filter((e: any) => e.function === "member-gate").map((e: any) => e.path);
  assert.deepEqual(gated.sort(), ["/downloads/*", "/files/*", "/library/*"]);
});

test("security headers on all static files; CSP keeps the browser talking only to us", () => {
  const all = cfg.headers.find((h: any) => h.for === "/*").values;
  const csp: string = all["Content-Security-Policy"];
  for (const d of ["connect-src 'self'", "frame-ancestors 'none'", "object-src 'none'", "script-src 'self'"]) assert.ok(csp.includes(d), d);
  assert.ok(!csp.includes("api.anthropic.com") && !csp.includes("api.github.com"), "browser must never call Claude/GitHub");
  assert.equal(all["X-Content-Type-Options"], "nosniff");
});

test("service worker is never cached long", () => {
  assert.equal(cfg.headers.find((h: any) => h.for === "/sw.js").values["Cache-Control"], "no-cache");
});

test("no secrets or env blocks in the public config", () => {
  assert.ok(!/sk-ant-|github_pat_|ANTHROPIC_API_KEY\s*=|GITHUB_TOKEN\s*=/.test(raw));
  assert.equal(cfg.context, undefined);
});
