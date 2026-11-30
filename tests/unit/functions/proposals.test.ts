// GET /api/proposals/:id, POST .../approve, POST .../reject against fake GitHub and the in-memory Blobs shim.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import getHandler from "../../../netlify/functions/proposal-get.mts";
import approveHandler from "../../../netlify/functions/proposal-approve.mts";
import rejectHandler from "../../../netlify/functions/proposal-reject.mts";
import type { ProposalRecord } from "../../../netlify/functions/_lib/schemas";
import { assertSecureHeaders, captureLogs, ctx, gitBlobSha, installFakes, req, resetBlobs, setTestEnv, TEST_EMAIL, TOKENS, type Fakes } from "./harness";

const ID = "p_TESTTESTTESTTESTTESTTE";
const OLD = "content/blog/old.md";
const OLD_TEXT = "---\ntitle: Old\n---\nline 1\nline 2\n";
let fakes: Fakes;
let logs: string[];

function seed(over: Partial<ProposalRecord> = {}): ProposalRecord {
  const rec: ProposalRecord = {
    id: ID, version: 1, status: "pending", agentId: "content-editor", summary: "Update old, add new",
    files: [
      { path: OLD, action: "update", content: "---\ntitle: Old\n---\nline 1\nline 2 changed\n", baseSha: gitBlobSha(OLD_TEXT) },
      { path: "content/blog/new.md", action: "create", content: "# New\n", baseSha: null, warnings: ["<meta>"] },
    ],
    baseCommit: "c".repeat(40), createdAt: "2026-11-29T10:00:00.000Z", createdBy: "owner-1",
    ...over,
  };
  globalThis.__SOLO_BLOBS__!.set(`proposals/${rec.id}`, { data: JSON.stringify(rec), metadata: {}, etag: '"seed"' });
  return rec;
}
const stored = (id = ID) => JSON.parse(globalThis.__SOLO_BLOBS__!.get(`proposals/${id}`)!.data) as ProposalRecord;
const approve = (o: Parameters<typeof req>[1] = {}, id = ID) => approveHandler(req(`/api/proposals/${id}/approve`, { method: "POST", ...o }), ctx({ id }));
const reject = (id = ID) => rejectHandler(req(`/api/proposals/${id}/reject`, { method: "POST" }), ctx({ id }));
const get = (id = ID) => getHandler(req(`/api/proposals/${id}`), ctx({ id }));

beforeEach(() => { logs = captureLogs(); setTestEnv(); resetBlobs(); fakes = installFakes({ files: { [OLD]: OLD_TEXT } }); });
afterEach(() => {
  expect(logs.join("\n")).not.toContain(TOKENS.owner);
  expect(logs.join("\n")).not.toContain(TEST_EMAIL);
  vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks();
});

describe("GET /api/proposals/:id", () => {
  it("returns per-file unified diffs against current main, counts, warnings and stale=false", async () => {
    seed();
    const res = await get();
    assertSecureHeaders(res);
    expect(res.status).toBe(200);
    const p = await res.json();
    expect(p).toMatchObject({ id: ID, status: "pending", agentId: "content-editor", headCommit: fakes.head(), commitSha: null });
    const [upd, crt] = p.files;
    expect(upd).toMatchObject({ path: OLD, action: "update", stale: false, added: 1, removed: 1 });
    expect(upd.diff).toContain(`--- a/${OLD}`);
    expect(upd.diff).toContain("-line 2\n+line 2 changed");
    expect(crt).toMatchObject({ action: "create", stale: false, added: 1, removed: 0, warnings: ["<meta>"] });
    expect(crt.diff).toContain("--- /dev/null");
  });

  it("stale=true when main changed the file since the proposal", async () => {
    seed();
    fakes.files[OLD] = "someone else edited this\n";
    const p = await (await get()).json();
    expect(p.files[0].stale).toBe(true);
  });

  it("400 for a malformed id (incl. traversal), 404 for unknown, 404 for a tampered record (§5.23)", async () => {
    for (const id of ["../../etc", "p_short", "123e4567-e89b-12d3-a456-426614174000", "p_AAAAAAAAAAAAAAAA/../x"]) expect((await get(id)).status).toBe(400);
    expect((await get("p_UNKNOWNUNKNOWNUNKNOWNX")).status).toBe(404);
    globalThis.__SOLO_BLOBS__!.set(`proposals/${ID}`, { data: JSON.stringify({ id: ID, status: "pending" }), metadata: {}, etag: "x" });
    expect((await get()).status).toBe(404);
  });

  it("502 with a generic body when GitHub fails", async () => {
    seed();
    fakes.gh.failGetsWith = 500;
    const res = await get();
    expect(res.status).toBe(502);
    expect((await res.json()).error.code).toBe("upstream_error");
  });
});

describe("POST /api/proposals/:id/approve", () => {
  it("commits the STORED content even if the body carries other content (§5.19), records decidedBy (§5.24)", async () => {
    seed();
    const res = await approve({ body: JSON.stringify({ files: [{ path: "netlify/functions/x.mts", content: "evil" }] }) });
    assertSecureHeaders(res);
    expect(res.status).toBe(200);
    const out = await res.json();
    expect(out).toMatchObject({ status: "committed", commitSha: fakes.head() });
    expect(out.commitUrl).toBe(`https://github.com/owner/repo/commit/${fakes.head()}`);
    const tree = fakes.calls.github.find((c) => c.path === "/git/trees")!.body;
    expect(tree.tree.map((e: any) => e.path)).toEqual([OLD, "content/blog/new.md"]);
    expect(JSON.stringify(tree)).not.toContain("evil");
    expect(tree.tree.every((e: any) => e.mode === "100644" && e.type === "blob")).toBe(true);
    const commit = fakes.calls.github.find((c) => c.path === "/git/commits")!.body;
    expect(commit.message).toContain(ID);
    expect(commit.message).not.toContain(TEST_EMAIL);
    expect(fakes.refUpdates()[0].body).toEqual({ sha: fakes.head(), force: false });
    expect(stored()).toMatchObject({ status: "committed", decidedBy: "owner-1", commitSha: fakes.head() });
  });

  it("a second approve → 409 with the current status, no GitHub calls (§5.20)", async () => {
    seed();
    expect((await approve()).status).toBe(200);
    const n = fakes.calls.github.length;
    const res = await approve();
    expect(res.status).toBe(409);
    expect(await res.json()).toMatchObject({ error: { code: "wrong_status" }, status: "committed" });
    expect(fakes.calls.github.length).toBe(n);
  });

  it("two concurrent approves → exactly one commit lands (§5.20)", async () => {
    seed();
    const [a, b] = await Promise.all([approve(), approve()]);
    const statuses = [a.status, b.status].sort();
    expect(statuses).toEqual([200, 409]);
    expect(fakes.refUpdates()).toHaveLength(1);
    expect(stored().status).toBe("committed");
  });

  it("main changed the file → conflict with the path, no tree/commit/ref write (§5.21)", async () => {
    seed();
    fakes.files[OLD] = "moved\n";
    const res = await approve();
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ status: "conflict", files: [OLD], reason: "file-changed" });
    expect(fakes.calls.github.some((c) => c.method !== "GET")).toBe(false);
    expect(stored()).toMatchObject({ status: "conflict", conflictPaths: [OLD] });
  });

  it("main moved between commit and ref update → conflict, never force (§5.21)", async () => {
    seed();
    fakes.gh.moveMainBeforePatch = true;
    expect(await (await approve()).json()).toEqual({ status: "conflict", files: [], reason: "branch-moved" });
    expect(fakes.refUpdates()).toHaveLength(1);
    expect(fakes.refUpdates()[0].body.force).toBe(false);
  });

  it("a stored proposal tampered to include netlify/ or knowledge/ is refused before any GitHub call (§5.22)", async () => {
    for (const path of ["netlify/functions/x.mts", "knowledge/x.md", "src/pages/agents/x.astro"]) {
      resetBlobs();
      seed({ files: [{ path, action: "create", content: "x", baseSha: null }] });
      const res = await approve();
      expect(res.status, path).toBe(422);
      expect((await res.json()).error.code).toBe("not_allowed");
      expect(stored().status).toBe("pending");
    }
    expect(fakes.calls.github).toHaveLength(0);
    expect(logs.join("\n")).toContain("allowlist_denied");
  });

  it("a transient GitHub failure → 502 and the proposal is back to pending for a retry", async () => {
    seed();
    fakes.gh.failGetsWith = 503;
    const res = await approve();
    expect(res.status).toBe(502);
    expect(stored().status).toBe("pending");
    expect(stored().decidedBy).toBeUndefined();
  });

  it("invalid token → 401, GitHub gets 0 requests and the stored proposal is unchanged (§5.17)", async () => {
    const before = JSON.stringify(seed());
    const res = await approve({ token: TOKENS.revoked });
    expect(res.status).toBe(401);
    expect(fakes.calls.github).toHaveLength(0);
    expect(JSON.stringify(stored())).toBe(before);
  });

  it("404 for an unknown proposal, 400 for a bad id", async () => {
    expect((await approve({}, "p_UNKNOWNUNKNOWNUNKNOWNX")).status).toBe(404);
    expect((await approve({}, "../x")).status).toBe(400);
  });
});

describe("POST /api/proposals/:id/reject", () => {
  it("pending → rejected with decidedBy, no GitHub calls; then 409", async () => {
    seed();
    const res = await reject();
    assertSecureHeaders(res);
    expect(await res.json()).toEqual({ status: "rejected" });
    expect(stored()).toMatchObject({ status: "rejected", decidedBy: "owner-1" });
    expect(fakes.calls.github).toHaveLength(0);
    const again = await reject();
    expect(again.status).toBe(409);
    expect((await again.json()).status).toBe("rejected");
    expect((await approve()).status).toBe(409); // can't approve a rejected one
  });
});
