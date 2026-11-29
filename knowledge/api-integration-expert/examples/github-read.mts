// Worked example: _lib/github.ts read side — the list_files and read_file tools.
// GET /git/trees/{sha}?recursive=1 and GET /contents/{path}?ref=… (≤1 MB JSON, base64). See ../docs/github-rest-api-reference.md
export const READ_DENY = [/(^|\/)\.env/, /\.(pem|key)$/];
const MAX_READ_BYTES = 200 * 1024;

export type GhCfg = { repo: string; token: string; ref?: string; fetchFn?: typeof fetch };

async function gh(cfg: GhCfg, path: string) {
  const res = await (cfg.fetchFn ?? fetch)(`https://api.github.com/repos/${cfg.repo}${path}`, {
    headers: { authorization: `Bearer ${cfg.token}`, accept: "application/vnd.github+json", "x-github-api-version": "2026-03-10" },
  });
  if (!res.ok) throw Object.assign(new Error(`GitHub ${res.status}`), { status: res.status, requestId: res.headers.get("x-github-request-id") });
  return res.json();
}

export async function listFiles(cfg: GhCfg, prefix = ""): Promise<string[]> {
  const tree = await gh(cfg, `/git/trees/${cfg.ref ?? "main"}?recursive=1`);
  return (tree.tree as { path: string; type: string }[])
    .filter((e) => e.type === "blob" && e.path.startsWith(prefix) && !READ_DENY.some((re) => re.test(e.path)))
    .map((e) => e.path);
}

export async function readFile(cfg: GhCfg, path: string): Promise<{ text: string; sha: string }> {
  if (READ_DENY.some((re) => re.test(path)) || path.includes("..")) throw new Error("Path not readable");
  const f = await gh(cfg, `/contents/${encodeURI(path)}?ref=${cfg.ref ?? "main"}`);
  if (Array.isArray(f) || f.type !== "file") throw new Error("Not a file");
  if (f.size > MAX_READ_BYTES) throw new Error("File too large to read");
  return { text: Buffer.from(f.content, "base64").toString("utf8"), sha: f.sha };
}
