import { test } from "node:test";
import assert from "node:assert/strict";
import { checkPath, checkProposal } from "./allowlist.mts";

test("only content/(blog|articles|trainings|resources)/<slug>.md is allowed", () => {
  for (const p of [
    "content/blog/price-your-offer.md",
    "content/articles/how-i-learned-to-say-no.md",
    "content/trainings/lesson-1.md",
    "content/resources/pricing-worksheet.md",
  ])
    assert.deepEqual(checkPath(p), { ok: true }, p);
});

test("docs/ (including docs/guides) is denied", () => {
  assert.deepEqual(checkPath("docs/guides/x.md"), { ok: false, reason: "denied path" });
  assert.deepEqual(checkPath("docs/expert-roster.md"), { ok: false, reason: "denied path" });
});

test("src/ is denied, including the agents page", () => {
  assert.deepEqual(checkPath("src/pages/agents/index.astro"), { ok: false, reason: "denied path" });
  assert.deepEqual(checkPath("src/styles/tokens.css"), { ok: false, reason: "denied path" });
});

test("code, config and team folders are denied", () => {
  for (const p of ["knowledge/security-expert/docs/x.md", ".claude/agents/x.md", "netlify/functions/agent-chat.mts",
    ".github/workflows/x.yml", "netlify.toml", "package.json", "public/sw.js"])
    assert.deepEqual(checkPath(p), { ok: false, reason: "denied path" }, p);
});

test("traversal with .. is denied, even when it would land on an allowed path", () => {
  for (const p of ["../x", "content/blog/../../netlify.toml", "content/blog/../blog/x.md", "content/blog/./x.md", "docs/../content/blog/x.md"])
    assert.equal(checkPath(p).ok, false, p);
  assert.equal((checkPath("content/blog/../../netlify.toml") as { reason: string }).reason, "empty, . or .. segment");
});

test("encoding and shape tricks are denied", () => {
  const bad = [
    "/etc/passwd", "C:/x.md", "content\\blog\\x.md", "content//blog/x.md", "", // absolute, drive, backslash, empty segment, empty
    "content/blog/%2e%2e/x.md", "content/blog/..%2fx.md", "content/blog/x%00.md", // percent-encoded: "%" never matches the slug
    "content/blog/x.md\0.js", "content/blog/x.md\n", // NUL byte, control character
    "content/blog/\uFF0E\uFF0E/x.md", // fullwidth dots are not "..", and are not slug characters
  ];
  for (const p of bad) assert.equal(checkPath(p).ok, false, p);
});

test("inside content/, the slug rule still applies", () => {
  for (const p of ["content/blog/.env", "content/blog/UPPER.md", "content/blog/x.js", "content/blog/sub/x.md",
    "content/blog/x.md.md", "content/blog/-x.md", "content/other/x.md", "content/x.md"])
    assert.equal(checkPath(p).ok, false, p);
});

test("non-NFC unicode lookalikes are rejected", () => {
  assert.deepEqual(checkPath("content/blog/cafe\u0301.md"), { ok: false, reason: "not NFC" }); // e + combining accent
});

test("proposal limits: size, count, duplicates, binary, script, denied path", () => {
  const ok = { path: "content/blog/a.md", action: "create" as const, content: "# Hi" };
  assert.equal(checkProposal([ok]).ok, true);
  assert.equal(checkProposal([{ ...ok, content: "x".repeat(300 * 1024) }]).ok, false);
  assert.equal(checkProposal(Array.from({ length: 21 }, (_, i) => ({ ...ok, path: `content/blog/a${i}.md` }))).ok, false);
  assert.equal(checkProposal([ok, ok]).ok, false);
  assert.equal(checkProposal([{ ...ok, content: "a\0b" }]).ok, false);
  assert.equal(checkProposal([{ ...ok, content: "<script>alert(1)</script>" }]).ok, false);
  assert.equal(checkProposal([ok, { ...ok, path: "docs/guides/x.md" }]).ok, false);
  assert.equal(checkProposal([{ path: "content/blog/old.md", action: "delete" }]).ok, true);
});
