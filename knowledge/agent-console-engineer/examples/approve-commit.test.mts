import { test } from "node:test";
import assert from "node:assert/strict";
import { approveAndCommit, type Proposal } from "./approve-commit.mts";

/** A tiny fake of the GitHub endpoints we use. `moveMainBeforePatch` simulates someone else pushing. */
function fakeGitHub(opts: { files?: Record<string, string>; moveMainBeforePatch?: boolean } = {}) {
  const calls: { method: string; path: string; body?: any; headers: Record<string, string> }[] = [];
  let head = "c0";
  const files = opts.files ?? {};
  const fetchFn = (async (url: string, init: RequestInit) => {
    const path = new URL(url).pathname.replace("/repos/owner/repo", "") + new URL(url).search;
    const method = init.method ?? "GET";
    const body = init.body ? JSON.parse(String(init.body)) : undefined;
    calls.push({ method, path, body, headers: init.headers as Record<string, string> });
    const json = (o: unknown, status = 200) => new Response(JSON.stringify(o), { status, headers: { "content-type": "application/json" } });
    if (method === "GET" && path === "/git/ref/heads/main") return json({ object: { sha: head } });
    if (method === "GET" && path.startsWith("/git/commits/")) return json({ sha: head, tree: { sha: "t0" } });
    if (method === "GET" && path.startsWith("/contents/")) {
      const p = decodeURI(path.slice("/contents/".length).split("?")[0]);
      return p in files ? json({ sha: files[p] }) : json({ message: "Not Found" }, 404);
    }
    if (method === "POST" && path === "/git/trees") return json({ sha: "t1" }, 201);
    if (method === "POST" && path === "/git/commits") return json({ sha: "c1" }, 201);
    if (method === "PATCH" && path === "/git/refs/heads/main") {
      if (opts.moveMainBeforePatch) return json({ message: "Update is not a fast forward" }, 422);
      head = body.sha; return json({ object: { sha: head } });
    }
    return json({ message: "unexpected" }, 500);
  }) as unknown as typeof fetch;
  return { fetchFn, calls, head: () => head };
}

const cfg = (fetchFn: typeof fetch) => ({ repo: "owner/repo", branch: "main", token: "github_pat_TEST", fetchFn });
const proposal = (over: Partial<Proposal> = {}): Proposal => ({
  id: "p1", agent: "content-editor", summary: "Add pricing post", status: "pending",
  files: [
    { path: "content/blog/pricing.md", action: "create", content: "# Pricing\n", baseSha: null },
    { path: "content/blog/old.md", action: "update", content: "# Updated\n", baseSha: "blobOld" },
  ],
  ...over,
});

test("happy path: tree → commit → fast-forward ref, one atomic commit", async () => {
  const gh = fakeGitHub({ files: { "content/blog/old.md": "blobOld" } });
  const saved: string[] = [];
  const out = await approveAndCommit(proposal(), cfg(gh.fetchFn), async (p) => { saved.push(p.status); });
  assert.equal(out.status, "committed");
  assert.equal(out.commitSha, "c1");
  assert.equal(gh.head(), "c1");
  assert.deepEqual(saved, ["committing", "committed"]);
  const tree = gh.calls.find((c) => c.path === "/git/trees")!;
  assert.equal(tree.body.base_tree, "t0");
  assert.ok(tree.body.tree.every((e: any) => e.mode === "100644" && e.type === "blob"));
  const patch = gh.calls.find((c) => c.method === "PATCH")!;
  assert.deepEqual(patch.body, { sha: "c1", force: false });
  assert.equal(gh.calls[0].headers["x-github-api-version"], "2026-03-10");
});

test("file changed since the proposal → conflict, nothing written", async () => {
  const gh = fakeGitHub({ files: { "content/blog/old.md": "someoneElsesBlob" } });
  const out = await approveAndCommit(proposal(), cfg(gh.fetchFn), async () => {});
  assert.equal(out.status, "conflict");
  assert.ok(!gh.calls.some((c) => c.method === "POST" || c.method === "PATCH"));
});

test("main moved between commit and ref update (422) → conflict, never force", async () => {
  const gh = fakeGitHub({ files: { "content/blog/old.md": "blobOld" }, moveMainBeforePatch: true });
  const out = await approveAndCommit(proposal(), cfg(gh.fetchFn), async () => {});
  assert.equal(out.status, "conflict");
  assert.equal(gh.calls.filter((c) => c.method === "PATCH").length, 1);
});

test("second approve of the same proposal is refused with 409", async () => {
  const gh = fakeGitHub();
  await assert.rejects(approveAndCommit(proposal({ status: "committed" }), cfg(gh.fetchFn), async () => {}), { status: 409 });
  assert.equal(gh.calls.length, 0);
});

test("a stored proposal with a denied path is re-checked and refused before any GitHub call", async () => {
  const gh = fakeGitHub();
  const bad = proposal({ files: [{ path: ".github/workflows/x.yml", action: "create", content: "on: push" }] });
  await assert.rejects(approveAndCommit(bad, cfg(gh.fetchFn), async () => {}), { status: 422 });
  assert.equal(gh.calls.length, 0);
});
