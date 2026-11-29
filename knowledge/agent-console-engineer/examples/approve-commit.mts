// Worked example: proposal-approve → one atomic commit on main via the GitHub Git Data API.
// get ref → get commit → conflict check per file → create tree → create commit → update ref (force:false)
// See ../docs/github-contents-commits-refs.md. `fetchFn` is injectable so tests use a fake GitHub.
import { checkProposal, type ProposedFile } from "../../security-expert/examples/allowlist.mts";

export type Proposal = {
  id: string; agent: string; summary: string;
  status: "pending" | "committing" | "committed" | "conflict" | "rejected";
  files: (ProposedFile & { baseSha?: string | null })[]; // baseSha = blob sha when proposed (null = file didn't exist)
  commitSha?: string;
};
export type GitHubCfg = { repo: string; branch: string; token: string; fetchFn?: typeof fetch };

export class GitHubError extends Error {
  status: number;
  constructor(status: number, message: string) { super(message); this.status = status; }
}

function gh(cfg: GitHubCfg) {
  const f = cfg.fetchFn ?? fetch;
  return async (method: string, path: string, body?: unknown) => {
    const res = await f(`https://api.github.com/repos/${cfg.repo}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${cfg.token}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": "2026-03-10",
        ...(body ? { "content-type": "application/json" } : {}),
      },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!res.ok) throw new GitHubError(res.status, `${method} ${path} → ${res.status}`);
    return res.status === 204 ? null : res.json();
  };
}

/** The caller has already checked the admin session, Origin and CSRF token, and loaded `p` from Blobs. */
export async function approveAndCommit(p: Proposal, cfg: GitHubCfg, save: (p: Proposal) => Promise<void>): Promise<Proposal> {
  if (p.status !== "pending") throw new GitHubError(409, "Proposal is not pending"); // double click → 409
  const verdict = checkProposal(p.files);                                            // re-validate from stored data
  if (!verdict.ok) throw new GitHubError(422, `Rejected: ${verdict.reason}`);
  await save({ ...p, status: "committing" });

  const call = gh(cfg);
  try {
    const ref = await call("GET", `/git/ref/heads/${cfg.branch}`);
    const head: string = ref.object.sha;
    const commit = await call("GET", `/git/commits/${head}`);

    for (const f of p.files) {                     // file-level conflict check against the current head
      if (f.baseSha === undefined) continue;
      const current = await call("GET", `/contents/${encodeURI(f.path)}?ref=${head}`).catch((e) => {
        if (e instanceof GitHubError && e.status === 404) return null;
        throw e;
      });
      if ((current?.sha ?? null) !== f.baseSha) {
        const out = { ...p, status: "conflict" as const };
        await save(out);
        return out;
      }
    }

    const tree = await call("POST", "/git/trees", {
      base_tree: commit.tree.sha,
      tree: p.files.map((f) =>
        f.action === "delete"
          ? { path: f.path, mode: "100644", type: "blob", sha: null }
          : { path: f.path, mode: "100644", type: "blob", content: f.content },
      ),
    });
    const newCommit = await call("POST", "/git/commits", {
      message: `${p.agent}: ${p.summary} (approved in Agent Console)`,
      tree: tree.sha,
      parents: [head],
    });
    await call("PATCH", `/git/refs/heads/${cfg.branch}`, { sha: newCommit.sha, force: false });
    const out = { ...p, status: "committed" as const, commitSha: newCommit.sha };
    await save(out);
    return out;
  } catch (e) {
    if (e instanceof GitHubError && (e.status === 409 || e.status === 422)) { // main moved under us
      const out = { ...p, status: "conflict" as const };
      await save(out);
      return out;
    }
    await save({ ...p, status: "pending" }); // let the owner retry after a transient failure
    throw e;
  }
}
