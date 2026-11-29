import { test } from "node:test";
import assert from "node:assert/strict";
import { listFiles, readFile } from "./github-read.mts";

const text = "---\ntitle: Pricing ✓\n---\nBody\n";
// GitHub wraps base64 at 60 chars with newlines; Buffer.from(…, "base64") must tolerate that.
const wrapped = Buffer.from(text).toString("base64").replace(/(.{60})/g, "$1\n");

const fetchFn = (async (url: string) => {
  const u = new URL(url);
  const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json", "x-github-request-id": "ABC" } });
  if (u.pathname.endsWith("/git/trees/main")) return json({ tree: [
    { path: "content/blog/pricing.md", type: "blob" }, { path: "content/blog", type: "tree" },
    { path: "content/.env", type: "blob" }, { path: "src/styles/tokens.css", type: "blob" },
  ] });
  if (u.pathname.endsWith("/contents/content/blog/pricing.md")) return json({ type: "file", size: text.length, sha: "blob1", encoding: "base64", content: wrapped });
  return json({ message: "Not Found" }, 404);
}) as unknown as typeof fetch;

const cfg = { repo: "owner/repo", token: "github_pat_TEST", fetchFn };

test("listFiles returns blobs under the prefix and hides denied paths", async () => {
  assert.deepEqual(await listFiles(cfg, "content/"), ["content/blog/pricing.md"]);
});

test("readFile decodes GitHub's wrapped base64 and returns the blob sha", async () => {
  assert.deepEqual(await readFile(cfg, "content/blog/pricing.md"), { text, sha: "blob1" });
});

test("denied and traversal paths are refused before any request", async () => {
  await assert.rejects(readFile(cfg, "content/.env"));
  await assert.rejects(readFile(cfg, "content/../netlify.toml"));
});

test("404 surfaces status and GitHub request id for logging", async () => {
  await assert.rejects(readFile(cfg, "content/blog/missing.md"), (e: any) => e.status === 404 && e.requestId === "ABC");
});
