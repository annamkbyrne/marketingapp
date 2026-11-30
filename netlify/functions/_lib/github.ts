// _lib/github.ts: read files and make one atomic commit through the GitHub REST API (plain fetch, no SDK).
// Docs: knowledge/api-integration-expert/docs/github-rest-api-reference.md (API version 2026-03-10, read 2026-11-29).
//
// Rules this module enforces:
// - Headers on every call: Authorization Bearer, Accept, X-GitHub-Api-Version 2026-03-10.
// - Only mode 100644 is ever written. Never force-update a ref.
// - 409/422 on the ref update means the branch moved: the proposal becomes "conflict", never retried with force.
// - GET requests retry on 5xx (2 retries, backoff). POST/PATCH never retry; 409/422 never retry.
// - The caller passes the token in. Nothing here logs or returns it.
// - The never-read/never-write path patterns live in ONE place: READ_DENY in ./allowlist (no second copy here).

import { READ_DENY } from "./allowlist";

export const GITHUB_API_VERSION = "2026-03-10";
export const DEFAULT_GITHUB_API_URL = "https://api.github.com";

export type GitHubCfg = {
  /** "owner/repo" */
  repo: string;
  branch: string;
  token: string;
  /** Test or local mock only. Default https://api.github.com. The caller must gate this. */
  apiUrl?: string;
  fetchFn?: typeof fetch;
  /** Backoff sleep for GET retries. Tests pass an instant one. */
  sleep?: (ms: number) => Promise<void>;
  /** Per-request timeout. Default 10 s (DEFAULT_TIMEOUT_MS). Tests pass a small one. */
  timeoutMs?: number;
  /** Optional caller signal (for example the function's own deadline). Merged with the timeout. */
  signal?: AbortSignal;
};

export const DEFAULT_TIMEOUT_MS = 10_000;

export class GitHubError extends Error {
  readonly status: number;
  /** x-github-request-id, safe to log. */
  readonly requestId?: string;
  constructor(status: number, message: string, requestId?: string) {
    super(message);
    this.name = "GitHubError";
    this.status = status;
    this.requestId = requestId;
  }
}

// ---------------------------------------------------------------- low-level call

function assertSafePath(path: string): void {
  if (
    path === "" ||
    path.startsWith("/") ||
    path.includes("\\") ||
    path.includes("\0") ||
    path.split("/").some((seg) => seg === ".." || seg === "." || seg === "")
  ) {
    throw new GitHubError(422, "Invalid path");
  }
}

const encodePath = (path: string) => path.split("/").map(encodeURIComponent).join("/");

type Json = any; // GitHub responses are narrowed at each use site below

async function call(cfg: GitHubCfg, method: "GET" | "POST" | "PATCH", path: string, body?: unknown): Promise<Json> {
  const f = cfg.fetchFn ?? fetch;
  const sleep = cfg.sleep ?? ((ms: number) => new Promise<void>((r) => setTimeout(r, ms)));
  const base = (cfg.apiUrl ?? DEFAULT_GITHUB_API_URL).replace(/\/+$/, "");
  const maxAttempts = method === "GET" ? 3 : 1;

  for (let attempt = 1; ; attempt++) {
    // A fresh timeout per attempt, merged with any caller signal.
    const timeoutSignal = AbortSignal.timeout(cfg.timeoutMs ?? DEFAULT_TIMEOUT_MS);
    const signal = cfg.signal ? AbortSignal.any([cfg.signal, timeoutSignal]) : timeoutSignal;
    let res: Response;
    try {
      res = await f(`${base}/repos/${cfg.repo}${path}`, {
        method,
        headers: {
          authorization: `Bearer ${cfg.token}`,
          accept: "application/vnd.github+json",
          "x-github-api-version": GITHUB_API_VERSION,
          ...(body !== undefined ? { "content-type": "application/json" } : {}),
        },
        body: body !== undefined ? JSON.stringify(body) : undefined,
        signal,
      });
    } catch (err) {
      // Our timeout becomes a retryable 504 (never a 409/422 conflict). Other errors (caller abort, network) pass through.
      if (timeoutSignal.aborted) throw new GitHubError(504, `GitHub ${method} ${path.split("?")[0]} timed out`);
      throw err;
    }
    if (res.ok) return res.status === 204 ? null : res.json();
    if (res.status >= 500 && attempt < maxAttempts) {
      await sleep(250 * 2 ** (attempt - 1));
      continue;
    }
    // Never include the response body or token in the message.
    throw new GitHubError(res.status, `GitHub ${method} ${path.split("?")[0]} failed with ${res.status}`, res.headers.get("x-github-request-id") ?? undefined);
  }
}

// ---------------------------------------------------------------- read side

const MAX_READ_BYTES = 200 * 1024;

export async function getHeadSha(cfg: GitHubCfg): Promise<string> {
  const ref = await call(cfg, "GET", `/git/ref/heads/${cfg.branch}`);
  return ref.object.sha as string;
}

/** Blob paths under `prefix` on the branch, with denied paths hidden. */
export async function listFiles(cfg: GitHubCfg, prefix = ""): Promise<string[]> {
  const { files, truncated } = await listFilesChecked(cfg, prefix);
  if (truncated) console.warn("github: recursive tree was truncated; file list is incomplete");
  return files;
}

/** Same as listFiles, plus GitHub's `truncated` flag (the recursive tree hit its size limit). */
export async function listFilesChecked(cfg: GitHubCfg, prefix = ""): Promise<{ files: string[]; truncated: boolean }> {
  const tree = await call(cfg, "GET", `/git/trees/${encodeURIComponent(cfg.branch)}?recursive=1`);
  const files = (tree.tree as { path: string; type: string }[])
    .filter((e) => e.type === "blob" && e.path.startsWith(prefix) && !READ_DENY.some((re) => re.test(e.path)))
    .map((e) => e.path);
  return { files, truncated: tree.truncated === true };
}

export async function readFile(cfg: GitHubCfg, path: string, ref?: string): Promise<{ text: string; sha: string }> {
  assertSafePath(path);
  if (READ_DENY.some((re) => re.test(path))) throw new GitHubError(403, "Path not readable");
  const f = await call(cfg, "GET", `/contents/${encodePath(path)}?ref=${encodeURIComponent(ref ?? cfg.branch)}`);
  if (Array.isArray(f) || f.type !== "file") throw new GitHubError(422, "Not a file");
  if (typeof f.size === "number" && f.size > MAX_READ_BYTES) throw new GitHubError(413, "File too large to read");
  // GitHub wraps base64 at 60 characters; Buffer tolerates the newlines.
  return { text: Buffer.from(f.content, "base64").toString("utf8"), sha: f.sha };
}

// ---------------------------------------------------------------- approve and commit

export type ProposalFile = {
  path: string;
  action: "create" | "update" | "delete";
  content: string;
  /** Blob sha when proposed. null = file did not exist. Required for update and delete. */
  baseSha?: string | null;
};

export type Proposal = {
  id: string;
  agent: string;
  summary: string;
  status: "pending" | "committing" | "committed" | "conflict" | "rejected";
  files: ProposalFile[];
  commitSha?: string;
  /** Set on "conflict": the file whose blob changed since the proposal (empty if the branch moved during the ref update). */
  conflictPaths?: string[];
  /** Set on "conflict": file-changed (blob differs), branch-moved (ref update refused), not-applicable (tree/commit POST refused with 409/422). */
  conflictReason?: "file-changed" | "branch-moved" | "not-applicable";
};

export type ValidateResult = { ok: true } | { ok: false; reason: string };

export type ApproveOptions = {
  /** Re-validate the STORED proposal (write allow-list, sizes). Required so no caller can forget. */
  validate: (files: ProposalFile[]) => ValidateResult;
  /** Persist the proposal after each status change. */
  save: (p: Proposal) => Promise<void>;
  /**
   * Called with the new commit's SHA after POST /git/commits and BEFORE the ref PATCH, so the caller can record it
   * (stale-"committing" recovery matches head against it). Best effort: if it throws or rejects, the commit goes on.
   */
  onCommitCreated?: (commitSha: string) => Promise<void>;
};

/**
 * One atomic commit. The caller has already checked the owner session, Origin and CSRF, loaded `p` from storage and
 * holds the compare-and-swap, so `p` may be "pending" or already "committing" (as stored). Returns the updated
 * proposal (committed or conflict). Throws GitHubError(409) if `p` is already committed, conflict or rejected,
 * GitHubError(422) if validation fails, and rethrows transient errors after resetting the proposal to pending.
 */
export async function approveAndCommit(p: Proposal, cfg: GitHubCfg, opts: ApproveOptions): Promise<Proposal> {
  if (p.status !== "pending" && p.status !== "committing") throw new GitHubError(409, "Proposal is not approvable"); // already decided
  const verdict = opts.validate(p.files);
  if (!verdict.ok) throw new GitHubError(422, `Rejected: ${verdict.reason}`);
  if (p.files.length === 0) throw new GitHubError(422, "Rejected: no files");
  for (const f of p.files) {
    assertSafePath(f.path);
    if (READ_DENY.some((re) => re.test(f.path))) throw new GitHubError(422, "Rejected: path not allowed");
    if (f.action !== "create" && f.baseSha === undefined) throw new GitHubError(422, "Rejected: baseSha missing");
  }

  await opts.save({ ...p, status: "committing" });
  const conflict = async (paths: string[], conflictReason: NonNullable<Proposal["conflictReason"]>): Promise<Proposal> => {
    const out: Proposal = { ...p, status: "conflict", conflictPaths: paths, conflictReason };
    await opts.save(out);
    return out;
  };

  // Set just before the ref PATCH: from then on a failure is ambiguous (GitHub may have applied it).
  let refSent = false;
  let newCommitSha: string | undefined;

  try {
    const head = await getHeadSha(cfg);
    const commit = await call(cfg, "GET", `/git/commits/${head}`);

    // File-level conflict check against the current head.
    for (const f of p.files) {
      const expected = f.baseSha ?? null;
      let current: string | null;
      try {
        const c = await call(cfg, "GET", `/contents/${encodePath(f.path)}?ref=${head}`);
        current = Array.isArray(c) ? "directory" : (c.sha as string);
      } catch (e) {
        if (e instanceof GitHubError && e.status === 404) current = null;
        else throw e;
      }
      if (current !== expected) return await conflict([f.path], "file-changed");
    }

    const tree = await call(cfg, "POST", "/git/trees", {
      base_tree: commit.tree.sha,
      tree: p.files.map((f) =>
        f.action === "delete"
          ? { path: f.path, mode: "100644", type: "blob", sha: null }
          : { path: f.path, mode: "100644", type: "blob", content: f.content },
      ),
    });
    const newCommit = await call(cfg, "POST", "/git/commits", {
      message: `${p.agent}: ${p.summary} (approved in Agent Console)`,
      tree: tree.sha,
      parents: [head],
    });
    newCommitSha = newCommit.sha as string;
    try {
      await opts.onCommitCreated?.(newCommitSha);
    } catch {
      // Best effort: recovery can still match on content. Never block or fail the commit (and log nothing here).
    }
    refSent = true;
    await call(cfg, "PATCH", `/git/refs/heads/${cfg.branch}`, { sha: newCommit.sha, force: false });

    const out: Proposal = { ...p, status: "committed", commitSha: newCommit.sha };
    await opts.save(out);
    return out;
  } catch (e) {
    if (e instanceof GitHubError && (e.status === 409 || e.status === 422)) {
      // After the PATCH was sent: the branch moved. Before it: the tree/commit POST was refused.
      return conflict([], refSent ? "branch-moved" : "not-applicable");
    }
    if (refSent && newCommitSha) {
      // Ambiguous: GitHub may have applied the PATCH and still returned 5xx or dropped the connection.
      let head: string | undefined;
      try {
        head = await getHeadSha(cfg);
      } catch {
        // second failure: fall through to pending
      }
      if (head === newCommitSha) {
        const out: Proposal = { ...p, status: "committed", commitSha: newCommitSha };
        await opts.save(out);
        return out;
      }
    }
    await opts.save({ ...p, status: "pending" }); // let the owner retry after a transient failure
    throw e;
  }
}

// ---------------------------------------------------------------- error mapping

export type SafeGitHubError = { status: number; userMessage: string; requestId?: string; retryable: boolean };

export function toSafeGitHubError(err: unknown): SafeGitHubError {
  if (!(err instanceof GitHubError)) return { status: 500, userMessage: "Something went wrong. Try again.", retryable: false };
  const requestId = err.requestId;
  switch (err.status) {
    case 401:
      return { status: 502, userMessage: "GitHub rejected our token. The owner needs to check GITHUB_TOKEN.", requestId, retryable: false };
    case 403:
    case 429:
      return { status: 502, userMessage: "GitHub refused the request or the hourly limit was reached. Try again later.", requestId, retryable: err.status === 429 };
    case 404:
      return { status: 404, userMessage: "That file was not found.", requestId, retryable: false };
    case 409:
      return { status: 409, userMessage: "This change can't be applied right now.", requestId, retryable: false };
    case 413:
      return { status: 413, userMessage: "That file is too large.", requestId, retryable: false };
    case 422:
      return { status: 422, userMessage: "This change was rejected.", requestId, retryable: false };
    default:
      return err.status >= 500
        ? { status: 502, userMessage: "GitHub had a problem. Try again.", requestId, retryable: true }
        : { status: 500, userMessage: "Something went wrong. Try again.", requestId, retryable: false };
  }
}
