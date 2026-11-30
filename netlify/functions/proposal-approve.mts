// POST /api/proposals/:id/approve: super_admin + Origin. The ONLY path that writes to main (api.md; Rook T14).
// The request body is never read: file contents come only from the stored proposal.
// Order: method → Origin → config → owner → id → load (strong) → pending? → re-run allow-list on STORED files →
// CAS pending→committing → Kai's approveAndCommit (baseSha check per file, tree, commit, PATCH ref force:false).
// Rook S3: a "committing" record older than 2 min (its function died) is recovered: if main already has the
// proposal's content (or the recorded commitSha), it becomes committed; otherwise it is CAS-reset to pending and
// this approve carries on. Arlo M1: once the ref update succeeded the commit is the truth; a failed Blobs save
// after it is logged, never turned into an error or a reset.
import { createHash } from "node:crypto";
import type { Config, Context } from "@netlify/functions";
import { checkProposal } from "./_lib/allowlist";
import { casProposal, loadProposal, setJSON } from "./_lib/blobs";
import { getConfig, githubCfg } from "./_lib/config";
import { approveAndCommit, getHeadSha, GitHubError, readFile, type GitHubCfg, type Proposal } from "./_lib/github";
import { errorResponse, json, logEvent, requireMethod, requireOwner, requireSameOrigin } from "./_lib/http";
import { PROPOSAL_ID, type ProposalRecord } from "./_lib/schemas";

const FN = "proposal-approve";

/** A function can't run longer than 60 s, so a "committing" record this old belongs to a dead invocation. */
export const STALE_COMMITTING_MS = 2 * 60_000;

/** Test seam: unit tests move the clock. */
export const approveClock = { now: () => Date.now() };

const gitBlobSha = (text: string) => createHash("sha1").update(`blob ${Buffer.byteLength(text, "utf8")}\0`).update(text, "utf8").digest("hex");

/** Does `head` already hold every file exactly as the proposal wants it? (create/update: same blob; delete: gone) */
async function headHasProposal(gh: GitHubCfg, rec: ProposalRecord, head: string): Promise<boolean> {
  for (const f of rec.files) {
    let sha: string | null = null;
    try {
      sha = (await readFile(gh, f.path, head)).sha;
    } catch (e) {
      if (!(e instanceof GitHubError && e.status === 404)) throw e;
    }
    const want = f.action === "delete" ? null : gitBlobSha(f.content ?? "");
    if (sha !== want) return false;
  }
  return true;
}

type Recovery = { kind: "committed"; record: ProposalRecord } | { kind: "pending"; record: ProposalRecord; etag: string } | { kind: "lost" };

async function recoverStaleCommitting(gh: GitHubCfg, rec: ProposalRecord, etag: string | undefined): Promise<Recovery> {
  const head = await getHeadSha(gh);
  const landed = (rec.commitSha !== undefined && rec.commitSha === head) || (await headHasProposal(gh, rec, head));
  if (landed) {
    const next: ProposalRecord = { ...rec, status: "committed" };
    // Rook R2: keep the recorded SHA (and link to it) only when it IS head. If the content match proved the change
    // landed some other way, that SHA may never have reached the branch, so drop both rather than mislead the audit.
    if (rec.commitSha !== undefined && rec.commitSha === head) {
      next.commitUrl = `https://github.com/${gh.repo}/commit/${rec.commitSha}`;
    } else {
      delete next.commitSha;
      delete next.commitUrl;
    }
    return (await casProposal(rec.id, etag, next)) ? { kind: "committed", record: next } : { kind: "lost" };
  }
  const next: ProposalRecord = { ...rec, status: "pending" };
  delete next.decidedAt;
  delete next.decidedBy;
  delete next.commitSha; // recorded before a ref update that never landed: not a real commit on main
  delete next.commitUrl;
  if (!(await casProposal(rec.id, etag, next))) return { kind: "lost" };
  const reloaded = await loadProposal(rec.id);
  return reloaded && reloaded !== "invalid" && reloaded.etag ? { kind: "pending", record: reloaded.record, etag: reloaded.etag } : { kind: "lost" };
}

export default async (req: Request, context: Context): Promise<Response> => {
  const requestId = context?.requestId;
  const early = requireMethod(req, "POST") ?? requireSameOrigin(req);
  if (early) {
    if (early.status === 403) logEvent({ fn: FN, requestId, status: 403, reason: "bad_origin" });
    return early;
  }
  let cfg;
  try {
    cfg = getConfig(process.env, context);
  } catch {
    return errorResponse(503, "not_configured");
  }
  const owner = await requireOwner(req, cfg, FN, requestId);
  if (!owner.ok) return owner.response;
  const userId = owner.user.id;
  const id = context?.params?.id ?? "";
  if (!PROPOSAL_ID.test(id)) return errorResponse(400, "bad_request");
  const gh = githubCfg(cfg, FN);
  if (!gh) return errorResponse(503, "not_configured");

  let loaded;
  try {
    loaded = await loadProposal(id);
  } catch {
    return errorResponse(500, "internal");
  }
  if (loaded === "invalid") {
    logEvent({ fn: FN, requestId, status: 404, reason: "record_invalid", proposalId: id, userId });
    return errorResponse(404, "not_found");
  }
  if (!loaded) return errorResponse(404, "not_found");
  let rec = loaded.record;
  let etag = loaded.etag;

  if (rec.status === "committing") {
    const age = approveClock.now() - Date.parse(rec.decidedAt ?? "");
    if (age <= STALE_COMMITTING_MS) return errorResponse(409, "wrong_status", { status: "committing", commitUrl: null });
    let r: Recovery;
    try {
      r = await recoverStaleCommitting(gh, rec, etag);
    } catch (e) {
      logEvent({ fn: FN, requestId, status: 502, reason: "upstream_error", proposalId: id, userId, upstreamStatus: e instanceof GitHubError ? e.status : undefined });
      return errorResponse(502, "upstream_error");
    }
    if (r.kind === "lost") return errorResponse(409, "wrong_status", { status: "committing", commitUrl: null });
    if (r.kind === "committed") {
      logEvent({ fn: FN, requestId, status: 200, result: "recovered_committed", proposalId: id, userId, commitSha: r.record.commitSha });
      return json(200, { status: "committed", commitSha: r.record.commitSha ?? null, commitUrl: r.record.commitUrl ?? null });
    }
    logEvent({ fn: FN, requestId, reason: "approve_reset_pending", result: "stale_committing", proposalId: id, userId });
    rec = r.record;
    etag = r.etag;
  }
  if (rec.status !== "pending") return errorResponse(409, "wrong_status", { status: rec.status, commitUrl: rec.commitUrl ?? null });

  // Re-validate the STORED files before any write or GitHub call.
  const verdict = checkProposal(rec.files);
  if (!verdict.ok) {
    logEvent({ fn: FN, requestId, status: 422, reason: "allowlist_denied", proposalId: id, path: verdict.reason, userId });
    return errorResponse(422, "not_allowed", { paths: rec.files.map((f) => f.path) });
  }

  const decided = { decidedAt: new Date().toISOString(), decidedBy: userId };
  // Compare-and-swap: two racing approves can't both get past this line.
  if (!(await casProposal(id, etag, { ...rec, status: "committing", ...decided }))) {
    return errorResponse(409, "wrong_status", { status: "committing", commitUrl: null });
  }

  const base = rec;
  // etag of the last write WE made to this record, so onCommitCreated can save the commit SHA as a compare-and-swap.
  let heldEtag: string | undefined;
  const save = async (p: Proposal) => {
    const next: ProposalRecord = { ...base, ...decided, status: p.status };
    if (p.commitSha) {
      next.commitSha = p.commitSha;
      next.commitUrl = `https://github.com/${gh.repo}/commit/${p.commitSha}`;
    }
    if (p.conflictPaths) next.conflictPaths = p.conflictPaths;
    if (p.conflictReason) next.conflictReason = p.conflictReason;
    if (p.status === "pending") { delete next.decidedAt; delete next.decidedBy; }
    try {
      heldEtag = (await setJSON("proposals", id, next)).etag;
    } catch (e) {
      // M1: the ref update already succeeded, so the commit is the truth. Don't fail the request or let the
      // caller reset anything; the record stays "committing" and S3 recovery marks it committed later.
      if (p.status === "committed") {
        logEvent({ fn: FN, requestId, reason: "save_after_commit_failed", proposalId: id, userId, commitSha: p.commitSha });
        return;
      }
      throw e;
    }
    if (p.status === "pending") logEvent({ fn: FN, requestId, reason: "approve_reset_pending", result: "transient_failure", proposalId: id, userId });
  };

  // Rook S3: record the new commit's SHA BEFORE the ref update, so a stale "committing" can be matched against head.
  // Compare-and-swap on the etag of our own last write; if it fails (or Blobs is down) carry on: content-match recovery works.
  const onCommitCreated = async (commitSha: string) => {
    try {
      if (!heldEtag) throw new Error("no etag");
      const r = await setJSON("proposals", id, { ...base, ...decided, status: "committing", commitSha }, { onlyIfMatch: heldEtag });
      if (!r.modified) throw new Error("etag mismatch");
      heldEtag = r.etag;
    } catch {
      logEvent({ fn: FN, requestId, reason: "commit_sha_not_recorded", proposalId: id, userId, commitSha });
    }
  };

  try {
    const out = await approveAndCommit(
      {
        id: rec.id,
        agent: rec.agentId,
        summary: `${rec.summary} [${rec.id}]`, // proposal id in the commit message (T18); never the email
        status: "committing", // as stored: we hold the compare-and-swap above
        files: rec.files.map((f) => ({ path: f.path, action: f.action, content: f.content ?? "", baseSha: f.baseSha })),
      },
      gh,
      { validate: checkProposal, save, onCommitCreated },
    );
    if (out.status === "committed") {
      const commitUrl = `https://github.com/${gh.repo}/commit/${out.commitSha}`;
      logEvent({ fn: FN, requestId, status: 200, result: "committed", proposalId: id, userId, commitSha: out.commitSha });
      return json(200, { status: "committed", commitSha: out.commitSha, commitUrl });
    }
    logEvent({ fn: FN, requestId, status: 200, result: out.conflictReason ?? "conflict", reason: "conflict", proposalId: id, userId });
    return json(200, { status: "conflict", files: out.conflictPaths ?? [], reason: out.conflictReason ?? "file-changed" });
  } catch (e) {
    const status = e instanceof GitHubError ? e.status : undefined;
    // 409/422 thrown before any write (Kai's own pre-checks): we set "committing", so put it back to pending.
    if (status === 409 || status === 422) {
      await save({ id, agent: rec.agentId, summary: rec.summary, status: "pending", files: [] }).catch(() => {}); // logs approve_reset_pending
      if (status === 409) {
        // Rook R6: a 409 is a status pre-check, not an allow-list denial (unreachable today: we hold the CAS).
        logEvent({ fn: FN, requestId, status: 409, reason: "wrong_status", proposalId: id, userId });
        return errorResponse(409, "wrong_status", { status: "pending", commitUrl: null });
      }
      logEvent({ fn: FN, requestId, status: 422, reason: "allowlist_denied", proposalId: id, userId });
      return errorResponse(422, "not_allowed", { paths: rec.files.map((f) => f.path) });
    }
    // Transient failure: Kai's approveAndCommit already saved "pending" so the owner can retry.
    logEvent({ fn: FN, requestId, status: 502, reason: "upstream_error", proposalId: id, userId, upstreamStatus: status });
    return errorResponse(502, "upstream_error");
  }
};

export const config: Config = {
  path: "/api/proposals/:id/approve",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
