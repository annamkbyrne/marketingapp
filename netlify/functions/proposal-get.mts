// GET /api/proposals/:id: super_admin. Loads a stored proposal and diffs each file against CURRENT main (api.md),
// so the owner reviews what will actually change. `stale` warns that Approve would return conflict.
// Diffs are plain text; the browser renders them with textContent only.
import type { Config, Context } from "@netlify/functions";
import { createTwoFilesPatch } from "diff";
import { loadProposal } from "./_lib/blobs";
import { getConfig, githubCfg } from "./_lib/config";
import { getHeadSha, GitHubError, readFile } from "./_lib/github";
import { errorResponse, json, logEvent, requireMethod, requireOwner } from "./_lib/http";
import { PROPOSAL_ID } from "./_lib/schemas";

const FN = "proposal-get";

export function countChanges(diff: string): { added: number; removed: number } {
  let added = 0, removed = 0;
  for (const line of diff.split("\n")) {
    if (line.startsWith("+++") || line.startsWith("---")) continue;
    if (line.startsWith("+")) added++;
    else if (line.startsWith("-")) removed++;
  }
  return { added, removed };
}

export default async (req: Request, context: Context): Promise<Response> => {
  const requestId = context?.requestId;
  const bad = requireMethod(req, "GET");
  if (bad) return bad;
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
  const gh = githubCfg(cfg, FN);
  if (!gh) return errorResponse(503, "not_configured");

  try {
    const loaded = await loadProposal(id);
    if (loaded === "invalid") {
      logEvent({ fn: FN, requestId, status: 404, reason: "record_invalid", proposalId: id });
      return errorResponse(404, "not_found");
    }
    if (!loaded) return errorResponse(404, "not_found");
    const p = loaded.record;

    let headCommit: string | null = null;
    const files = [];
    if (p.status === "pending") {
      headCommit = await getHeadSha(gh);
      for (const f of p.files) {
        let current: { text: string; sha: string } | null = null;
        try {
          current = await readFile(gh, f.path, headCommit);
        } catch (e) {
          if (!(e instanceof GitHubError && e.status === 404)) throw e;
        }
        const oldText = current?.text ?? "";
        const newText = f.action === "delete" ? "" : (f.content ?? "");
        const diff = createTwoFilesPatch(
          current ? `a/${f.path}` : "/dev/null",
          f.action === "delete" ? "/dev/null" : `b/${f.path}`,
          oldText, newText, undefined, undefined, { context: 3 },
        );
        const currentSha = current?.sha ?? null;
        files.push({
          path: f.path, action: f.action, baseSha: f.baseSha, currentSha,
          stale: currentSha !== f.baseSha,
          bytes: Buffer.byteLength(newText, "utf8"),
          warnings: f.warnings ?? [],
          diff, ...countChanges(diff),
        });
      }
    } else {
      for (const f of p.files) files.push({ path: f.path, action: f.action, baseSha: f.baseSha, currentSha: null, stale: false, bytes: Buffer.byteLength(f.content ?? "", "utf8"), warnings: f.warnings ?? [], diff: null, added: 0, removed: 0 });
    }

    logEvent({ fn: FN, requestId, status: 200, userId: owner.user.id, proposalId: id });
    return json(200, {
      id: p.id, status: p.status, agentId: p.agentId, summary: p.summary, createdAt: p.createdAt,
      baseCommit: p.baseCommit, headCommit, files,
      commitSha: p.commitSha ?? null, commitUrl: p.commitUrl ?? null, conflictPaths: p.conflictPaths ?? [], conflictReason: p.conflictReason ?? null,
    });
  } catch (e) {
    logEvent({ fn: FN, requestId, status: 502, reason: "upstream_error", proposalId: id, upstreamStatus: e instanceof GitHubError ? e.status : undefined });
    return errorResponse(502, "upstream_error");
  }
};

export const config: Config = { path: "/api/proposals/:id" };
