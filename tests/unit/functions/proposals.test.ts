// GET /api/proposals/:id, POST .../approve, POST .../reject against fake GitHub and the in-memory Blobs shim.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import getHandler from "../../../netlify/functions/proposal-get.mts";
import approveHandler, { approveClock } from "../../../netlify/functions/proposal-approve.mts";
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

describe("approve: fix round", () => {
  const NEW_TEXT = "---\ntitle: Old\n---\nline 1\nline 2 changed\n";
  const committingSince = (msAgo: number, over: Partial<ProposalRecord> = {}) =>
    seed({ status: "committing", decidedAt: new Date(Date.now() - msAgo).toISOString(), decidedBy: "owner-1", ...over });
  afterEach(() => { approveClock.now = () => Date.now(); });

  it("Rook S1: a stored proposal for docs/guides/x.md is refused at approve before any GitHub call", async () => {
    seed({ files: [{ path: "docs/guides/x.md", action: "create", content: "# Guide\n", baseSha: null }] });
    const res = await approve();
    expect(res.status).toBe(422);
    expect(fakes.calls.github).toHaveLength(0);
    expect(stored().status).toBe("pending");
  });

  it("Rook S3: a fresh 'committing' (< 2 min) → 409, no GitHub call", async () => {
    committingSince(30_000);
    const res = await approve();
    expect(res.status).toBe(409);
    expect((await res.json()).status).toBe("committing");
    expect(fakes.calls.github).toHaveLength(0);
  });

  it("Rook S3: a stale 'committing' whose content is already on main → committed, no new commit", async () => {
    committingSince(3 * 60_000);
    fakes.files[OLD] = NEW_TEXT; // the earlier, interrupted approve landed
    fakes.files["content/blog/new.md"] = "# New\n";
    const res = await approve();
    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe("committed");
    expect(fakes.refUpdates()).toHaveLength(0);
    expect(stored().status).toBe("committed");
    expect(logs.join("\n")).toContain("recovered_committed");
  });

  it("Rook S3: a stale 'committing' whose recorded commitSha is head → committed with its URL", async () => {
    const sha = "a".repeat(40);
    fakes.setHead(sha);
    committingSince(3 * 60_000, { commitSha: sha });
    const out = await (await approve()).json();
    expect(out).toMatchObject({ status: "committed", commitSha: sha, commitUrl: `https://github.com/owner/repo/commit/${sha}` });
    expect(fakes.refUpdates()).toHaveLength(0);
  });

  it("Kai L3/S3: the new commit SHA is saved on the 'committing' record BEFORE the ref update", async () => {
    seed();
    const real = fakes.fetchFn.getMockImplementation()!;
    let atPatch: ProposalRecord | undefined;
    fakes.fetchFn.mockImplementation(async (input, init) => {
      if ((init?.method ?? "GET") === "PATCH") atPatch = stored();
      return real(input, init);
    });
    const out = await (await approve()).json();
    expect(out.status).toBe("committed");
    expect(atPatch).toMatchObject({ status: "committing", commitSha: fakes.head(), decidedBy: "owner-1" });
    expect(stored()).toMatchObject({ status: "committed", commitSha: fakes.head() });
  });

  it("Kai S3: the SHA saved before the ref update lets recovery match head even when main's content has moved on", async () => {
    seed();
    const map = globalThis.__SOLO_BLOBS__!;
    const realSet = map.set.bind(map);
    map.set = ((k: string, v: { data: string; metadata: Record<string, unknown>; etag: string }) => {
      if (k === `proposals/${ID}` && v.data.includes('"status":"committed"')) throw new Error("blobs down");
      return realSet(k, v);
    }) as typeof map.set;
    expect((await approve()).status).toBe(200); // landed, but the 'committed' save failed
    const sha = fakes.head();
    expect(stored().commitSha).toBe(sha);
    expect(stored()).toMatchObject({ status: "committing", commitSha: expect.stringMatching(/^d+\d$/) });
    map.set = realSet as typeof map.set;
    fakes.files[OLD] = "edited again after the commit\n"; // content-match can no longer prove it landed
    approveClock.now = () => Date.now() + 3 * 60_000;
    const res = await approve();
    expect(await res.json()).toMatchObject({ status: "committed", commitSha: sha, commitUrl: `https://github.com/owner/repo/commit/${sha}` });
    expect(fakes.refUpdates()).toHaveLength(1);
    expect(logs.join("\n")).toContain("recovered_committed");
  });

  it("Kai: if saving the SHA fails, the approve carries on and commits (logged, content-match recovery still possible)", async () => {
    seed();
    const map = globalThis.__SOLO_BLOBS__!;
    const realSet = map.set.bind(map);
    map.set = ((k: string, v: { data: string; metadata: Record<string, unknown>; etag: string }) => {
      if (k === `proposals/${ID}` && v.data.includes('"status":"committing"') && v.data.includes('"commitSha"')) throw new Error("blobs down");
      return realSet(k, v);
    }) as typeof map.set;
    const res = await approve();
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "committed", commitSha: fakes.head() });
    expect(fakes.refUpdates()).toHaveLength(1);
    expect(logs.join("\n")).toContain("commit_sha_not_recorded");
    expect(stored().status).toBe("committed");
  });

  it("Kai S3: a stale 'committing' with a recorded SHA that is NOT head and content not on main → reset to pending, SHA dropped, commits once", async () => {
    committingSince(3 * 60_000, { commitSha: "b".repeat(40) });
    const out = await (await approve()).json();
    expect(out).toMatchObject({ status: "committed", commitSha: fakes.head() });
    expect(out.commitSha).not.toBe("b".repeat(40));
    expect(fakes.refUpdates()).toHaveLength(1);
  });

  it("Rook R2: content on main but the recorded commitSha is NOT head → committed with commitSha and commitUrl dropped", async () => {
    committingSince(3 * 60_000, { commitSha: "b".repeat(40), commitUrl: `https://github.com/owner/repo/commit/${"b".repeat(40)}` });
    fakes.files[OLD] = NEW_TEXT; // landed some other way; "bbbb…" may never have reached main
    fakes.files["content/blog/new.md"] = "# New\n";
    const res = await approve();
    expect(await res.json()).toMatchObject({ status: "committed", commitSha: null, commitUrl: null });
    expect(fakes.refUpdates()).toHaveLength(0);
    expect(stored().status).toBe("committed");
    expect(stored().commitSha).toBeUndefined();
    expect(stored().commitUrl).toBeUndefined();
  });

  it("Rook S3: a stale 'committing' that never landed → reset to pending (logged) and this approve commits once", async () => {
    committingSince(3 * 60_000);
    const res = await approve();
    expect(res.status).toBe(200);
    expect((await res.json()).status).toBe("committed");
    expect(fakes.refUpdates()).toHaveLength(1);
    expect(logs.join("\n")).toContain("approve_reset_pending");
  });

  it("Rook logging: a transient failure logs approve_reset_pending", async () => {
    seed();
    fakes.gh.failGetsWith = 503;
    expect((await approve()).status).toBe(502);
    expect(logs.join("\n")).toContain('"reason":"approve_reset_pending"');
  });

  it("Arlo M1: the ref moved but saving 'committed' to Blobs failed → still 200 committed, no reset, logged", async () => {
    seed();
    const map = globalThis.__SOLO_BLOBS__!;
    const realSet = map.set.bind(map);
    map.set = ((k: string, v: { data: string; metadata: Record<string, unknown>; etag: string }) => {
      if (k === `proposals/${ID}` && v.data.includes('"status":"committed"')) throw new Error("blobs down");
      return realSet(k, v);
    }) as typeof map.set;
    const res = await approve();
    expect(res.status).toBe(200);
    expect(await res.json()).toMatchObject({ status: "committed", commitSha: fakes.head() });
    expect(fakes.refUpdates()).toHaveLength(1);
    expect(stored().status).toBe("committing"); // not reset to pending: S3 recovery will mark it committed
    expect(logs.join("\n")).toContain("save_after_commit_failed");
    // ...and it does, on the next approve after 2 minutes, without a second commit
    map.set = realSet as typeof map.set;
    approveClock.now = () => Date.now() + 3 * 60_000;
    expect((await (await approve()).json()).status).toBe("committed");
    expect(fakes.refUpdates()).toHaveLength(1);
    expect(stored().status).toBe("committed");
  });

  it("Kai: the tree POST refused (422) → conflict with reason not-applicable, stored and returned by GET", async () => {
    seed();
    fakes.gh.failTreesWith = 422;
    expect(await (await approve()).json()).toEqual({ status: "conflict", files: [], reason: "not-applicable" });
    expect(stored()).toMatchObject({ status: "conflict", conflictReason: "not-applicable" });
    expect((await (await get()).json()).conflictReason).toBe("not-applicable");
  });
});
