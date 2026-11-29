// _lib/github.ts: read files and make one atomic commit through the GitHub REST API (plain fetch, no SDK).
// Docs: knowledge/api-integration-expert/docs/github-rest-api-reference.md (API version 2026-03-10, read 2026-11-29).
//
// Rules this module enforces:
// - Headers on every call: Authorization Bearer, Accept, X-GitHub-Api-Version 2026-03-10.
// - Only mode 100644 is ever written. Never force-update a ref.
// - 409/422 on the ref update means the branch moved: the proposal becomes "conflict", never retried with force.
// - GET requests retry on 5xx (2 retries, backoff). POST/PATCH never retry; 409/422 never retry.
// - The caller passes the token in. Nothing here logs or returns it.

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
};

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

/** Paths that can never be read or written, whatever the allow-list says (defense in depth). */
export const READ_DENY: readonly RegExp[] = [/(^|\/)\.env/, /\.(pem|key)$/];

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
    const res = await f(`${base}/repos/${cfg.repo}${path}`, {
      method,
      headers: {
        authorization: `Bearer ${cfg.token}`,
        accept: "application/vnd.github+json",
        "x-github-api-version": GITHUB_API_VERSION,
        ...(body !== undefined ? { "content-type": "application/json" } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
    });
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
  const tree = await call(cfg, "GET", `/git/trees/${encodeURIComponent(cfg.branch)}?recursive=1`);
  return (tree.tree as { path: string; type: string }[])
    .filter((e) => e.type === "blob" && e.path.startsWith(prefix) && !READ_DENY.some((re) => re.test(e.path)))
    .map((e) => e.path);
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
};

export type ValidateResult = { ok: true } | { ok: false; reason: string };

export type ApproveOptions = {
  /** Re-validate the STORED proposal (write allow-list, sizes). Required so no caller can forget. */
  validate: (files: ProposalFile[]) => ValidateResult;
  /** Persist the proposal after each status change. */
  save: (p: Proposal) => Promise<void>;
};

/**
 * One atomic commit. The caller has already checked the owner session, Origin and CSRF, and loaded `p` from storage.
 * Returns the updated proposal (committed or conflict). Throws GitHubError(409) if not pending,
 * GitHubError(422) if validation fails, and rethrows transient errors after resetting the proposal to pending.
 */
export async function approveAndCommit(p: Proposal, cfg: GitHubCfg, opts: ApproveOptions): Promise<Proposal> {
  if (p.status !== "pending") throw new GitHubError(409, "Proposal is not pending"); // double click
  const verdict = opts.validate(p.files);
  if (!verdict.ok) throw new GitHubError(422, `Rejected: ${verdict.reason}`);
  if (p.files.length === 0) throw new GitHubError(422, "Rejected: no files");
  for (const f of p.files) {
    assertSafePath(f.path);
    if (READ_DENY.some((re) => re.test(f.path))) throw new GitHubError(422, "Rejected: path not allowed");
    if (f.action !== "create" && f.baseSha === undefined) throw new GitHubError(422, "Rejected: baseSha missing");
  }

  await opts.save({ ...p, status: "committing" });
  const conflict = async (paths: string[] = []): Promise<Proposal> => {
    const out: Proposal = { ...p, status: "conflict", conflictPaths: paths };
    await opts.save(out);
    return out;
  };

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
      if (current !== expected) return await conflict([f.path]);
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
    await call(cfg, "PATCH", `/git/refs/heads/${cfg.branch}`, { sha: newCommit.sha, force: false });

    const out: Proposal = { ...p, status: "committed", commitSha: newCommit.sha };
    await opts.save(out);
    return out;
  } catch (e) {
    if (e instanceof GitHubError && (e.status === 409 || e.status === 422)) return conflict(); // branch moved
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
