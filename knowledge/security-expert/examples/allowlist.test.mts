import { test } from "node:test";
import assert from "node:assert/strict";
import { checkPath, checkProposal } from "./allowlist.mts";

test("allowed paths pass", () => {
  for (const p of ["content/blog/price-your-offer.md", "content/trainings/lesson-1.md", "src/styles/tokens.css", "docs/guide.md"])
    assert.deepEqual(checkPath(p), { ok: true }, p);
});

test("the cases docs/05 requires are rejected", () => {
  const bad = [
    "../x", "/etc/passwd", "content/blog/../../netlify.toml", "content\\blog\\x.md",
    "netlify/functions/agent-chat.mts", ".github/workflows/x.yml", ".claude/agents/x.md",
    "package.json", "netlify.toml", "public/sw.js", "src/pages/console/index.astro",
    "content/blog/.env", "content/blog/UPPER.md", "content/blog/x.js", "content//blog/x.md", "",
  ];
  for (const p of bad) assert.equal(checkPath(p).ok, false, p);
});

test("non-NFC unicode lookalikes are rejected", () => {
  assert.equal(checkPath("content/blog/café.md").ok, false);
});

test("proposal limits: size, count, duplicates, binary", () => {
  const ok = { path: "content/blog/a.md", action: "create" as const, content: "# Hi" };
  assert.equal(checkProposal([ok]).ok, true);
  assert.equal(checkProposal([{ ...ok, content: "x".repeat(300 * 1024) }]).ok, false);
  assert.equal(checkProposal(Array.from({ length: 21 }, (_, i) => ({ ...ok, path: `content/blog/a${i}.md` }))).ok, false);
  assert.equal(checkProposal([ok, ok]).ok, false);
  assert.equal(checkProposal([{ ...ok, content: "a\0b" }]).ok, false);
  assert.equal(checkProposal([{ path: "content/blog/old.md", action: "delete" }]).ok, true);
});
