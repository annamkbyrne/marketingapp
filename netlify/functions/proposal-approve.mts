// POST /api/proposals/:id/approve: super_admin + Origin. The ONLY path that writes to main (api.md; Rook T14).
// The request body is never read: file contents come only from the stored proposal.
// Order: method → Origin → config → owner → id → load (strong) → pending? → re-run allow-list on STORED files →
// CAS pending→committing → Kai's approveAndCommit (baseSha check per file, tree, commit, PATCH ref force:false).
import type { Config, Context } from "@netlify/functions";
import { checkProposal } from "./_lib/allowlist";
import { casProposal, loadProposal, setJSON } from "./_lib/blobs";
import { getConfig, githubCfg } from "./_lib/config";
import { approveAndCommit, GitHubError, type Proposal } from "./_lib/github";
import { errorResponse, json, logEvent, requireMethod, requireOwner, requireSameOrigin } from "./_lib/http";
import { PROPOSAL_ID, type ProposalRecord } from "./_lib/schemas";

const FN = "proposal-approve";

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
  const gh = githubCfg(cfg);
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
  const rec = loaded.record;
  if (rec.status !== "pending") return errorResponse(409, "wrong_status", { status: rec.status, commitUrl: rec.commitUrl ?? null });

  // Re-validate the STORED files before any write or GitHub call.
  const verdict = checkProposal(rec.files);
  if (!verdict.ok) {
    logEvent({ fn: FN, requestId, status: 422, reason: "allowlist_denied", proposalId: id, path: verdict.reason, userId });
    return errorResponse(422, "not_allowed", { paths: rec.files.map((f) => f.path) });
  }

  const decided = { decidedAt: new Date().toISOString(), decidedBy: userId };
  // Compare-and-swap: two racing approves can't both get past this line.
  if (!(await casProposal(id, loaded.etag, { ...rec, status: "committing", ...decided }))) {
    return errorResponse(409, "wrong_status", { status: "committing", commitUrl: null });
  }

  const save = async (p: Proposal) => {
    const next: ProposalRecord = { ...rec, ...decided, status: p.status };
    if (p.commitSha) {
      next.commitSha = p.commitSha;
      next.commitUrl = `https://github.com/${gh.repo}/commit/${p.commitSha}`;
    }
    if (p.conflictPaths) next.conflictPaths = p.conflictPaths;
    if (p.status === "pending") { delete next.decidedAt; delete next.decidedBy; }
    await setJSON("proposals", id, next);
  };

  try {
    const out = await approveAndCommit(
      {
        id: rec.id,
        agent: rec.agentId,
        summary: `${rec.summary} [${rec.id}]`, // proposal id in the commit message (T18); never the email
        status: "pending", // we hold "committing" in Blobs; Kai's function re-checks pending on this copy
        files: rec.files.map((f) => ({ path: f.path, action: f.action, content: f.content ?? "", baseSha: f.baseSha })),
      },
      gh,
      { validate: checkProposal, save },
    );
    if (out.status === "committed") {
      const commitUrl = `https://github.com/${gh.repo}/commit/${out.commitSha}`;
      logEvent({ fn: FN, requestId, status: 200, result: "committed", proposalId: id, userId, commitSha: out.commitSha });
      return json(200, { status: "committed", commitSha: out.commitSha, commitUrl });
    }
    logEvent({ fn: FN, requestId, status: 200, result: "conflict", reason: "conflict", proposalId: id, userId });
    return json(200, { status: "conflict", files: out.conflictPaths ?? [] });
  } catch (e) {
    const status = e instanceof GitHubError ? e.status : undefined;
    // 409/422 thrown before any write (Kai's own pre-checks): we set "committing", so put it back to pending.
    if (status === 409 || status === 422) {
      await save({ id, agent: rec.agentId, summary: rec.summary, status: "pending", files: [] }).catch(() => {});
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
