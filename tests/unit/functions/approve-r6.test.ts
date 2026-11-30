// Rook R6: a 409 thrown by approveAndCommit is a status pre-check, never logged as allowlist_denied.
// approveAndCommit is replaced here because the handler's own CAS and allow-list run first, so neither path is
// reachable through the fake GitHub.
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import type { ProposalRecord } from "../../../netlify/functions/_lib/schemas";
import { captureLogs, ctx, gitBlobSha, installFakes, req, resetBlobs, setTestEnv, TOKENS } from "./harness";

const thrown = vi.hoisted(() => ({ status: 409 }));
vi.mock("../../../netlify/functions/_lib/github", async (importOriginal) => {
  const real = await importOriginal<typeof import("../../../netlify/functions/_lib/github")>();
  return {
    ...real,
    approveAndCommit: vi.fn(async () => {
      throw new real.GitHubError(thrown.status, "pre-check");
    }),
  };
});
const { default: approveHandler } = await import("../../../netlify/functions/proposal-approve.mts");

const ID = "p_R6R6R6R6R6R6R6R6R6R6R6";
const seed = () => {
  const rec: ProposalRecord = {
    id: ID, version: 1, status: "pending", agentId: "content-editor", summary: "Update old",
    files: [{ path: "content/blog/old.md", action: "update", content: "x\n", baseSha: gitBlobSha("y\n") }],
    baseCommit: "c".repeat(40), createdAt: "2026-11-29T10:00:00.000Z", createdBy: "owner-1",
  };
  globalThis.__SOLO_BLOBS__!.set(`proposals/${ID}`, { data: JSON.stringify(rec), metadata: {}, etag: '"seed"' });
};
const stored = () => JSON.parse(globalThis.__SOLO_BLOBS__!.get(`proposals/${ID}`)!.data) as ProposalRecord;

describe("Rook R6: approve error labels", () => {
  let logs: string[];
  beforeEach(() => { logs = captureLogs(); setTestEnv(); resetBlobs(); installFakes(); seed(); });
  afterEach(() => {
    expect(logs.join("\n")).not.toContain(TOKENS.owner);
    vi.unstubAllEnvs(); vi.unstubAllGlobals(); vi.restoreAllMocks();
  });

  it("409 from approveAndCommit → 409 wrong_status, logged wrong_status (not allowlist_denied), back to pending", async () => {
    thrown.status = 409;
    const res = await approveHandler(req(`/api/proposals/${ID}/approve`, { method: "POST" }), ctx({ id: ID }));
    expect(res.status).toBe(409);
    expect((await res.json()).error.code).toBe("wrong_status");
    expect(logs.join("\n")).not.toContain("allowlist_denied");
    expect(logs.join("\n")).toContain("wrong_status");
    expect(stored().status).toBe("pending");
  });

  it("422 from approveAndCommit → 422 not_allowed, logged allowlist_denied, back to pending", async () => {
    thrown.status = 422;
    const res = await approveHandler(req(`/api/proposals/${ID}/approve`, { method: "POST" }), ctx({ id: ID }));
    expect(res.status).toBe(422);
    expect((await res.json()).error.code).toBe("not_allowed");
    expect(logs.join("\n")).toContain("allowlist_denied");
    expect(stored().status).toBe("pending");
  });
});
