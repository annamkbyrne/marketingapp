// POST /api/proposals/:id/reject: super_admin + Origin. Body ignored. pending → rejected (compare-and-swap). No GitHub calls.
import type { Config, Context } from "@netlify/functions";
import { casProposal, loadProposal } from "./_lib/blobs";
import { getConfig } from "./_lib/config";
import { errorResponse, json, logEvent, requireMethod, requireOwner, requireSameOrigin } from "./_lib/http";
import { PROPOSAL_ID } from "./_lib/schemas";

const FN = "proposal-reject";

export default async (req: Request, context: Context): Promise<Response> => {
  const requestId = context?.requestId;
  const early = requireMethod(req, "POST") ?? requireSameOrigin(req);
  if (early) return early;
  let cfg;
  try {
    cfg = getConfig(process.env, context);
  } catch {
    return errorResponse(503, "not_configured");
  }
  const owner = await requireOwner(req, cfg, FN, requestId);
  if (!owner.ok) return owner.response;
  const id = context?.params?.id ?? "";
  if (!PROPOSAL_ID.test(id)) return errorResponse(400, "bad_request");

  try {
    const loaded = await loadProposal(id);
    if (!loaded || loaded === "invalid") return errorResponse(404, "not_found");
    const p = loaded.record;
    if (p.status !== "pending") return errorResponse(409, "wrong_status", { status: p.status, commitUrl: p.commitUrl ?? null });
    const ok = await casProposal(id, loaded.etag, { ...p, status: "rejected", decidedAt: new Date().toISOString(), decidedBy: owner.user.id });
    if (!ok) return errorResponse(409, "wrong_status", { status: "unknown" });
    logEvent({ fn: FN, requestId, status: 200, userId: owner.user.id, proposalId: id, result: "rejected" });
    return json(200, { status: "rejected" });
  } catch {
    logEvent({ fn: FN, requestId, status: 500, reason: "internal", proposalId: id });
    return errorResponse(500, "internal");
  }
};

export const config: Config = { path: "/api/proposals/:id/reject" };
