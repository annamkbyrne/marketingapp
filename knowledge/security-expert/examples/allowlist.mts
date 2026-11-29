// Worked example: the Agent Console write allow-list (docs/04 §4.4).
// Run this check in propose_changes AND again in proposal-approve.
export const WRITE_ALLOW: RegExp[] = [
  /^content\/(blog|articles|trainings|resources)\/[a-z0-9-]+\.md$/,
  /^src\/styles\/[a-z0-9-]+\.css$/,
  /^docs\/[a-z0-9-]+\.md$/,
];
export const WRITE_DENY: RegExp[] = [
  /^netlify\//, /^netlify\.toml$/, /^\.github\//, /^\.claude\//,
  /^package(-lock)?\.json$/, /^(pnpm-lock\.yaml|yarn\.lock)$/, /^astro\.config\./,
  /^public\/(sw\.js|manifest\.webmanifest|_headers|_redirects)$/, /^src\/pages\/console\//,
  /(^|\/)\.env/, /^scripts\//,
];
export const LIMITS = { maxFiles: 20, maxFileBytes: 200 * 1024, maxTotalBytes: 1024 * 1024 };

export type ProposedFile = { path: string; action: "create" | "update" | "delete"; content?: string };
export type Verdict = { ok: true } | { ok: false; reason: string };

export function checkPath(path: string): Verdict {
  if (typeof path !== "string" || path.length === 0 || path.length > 200) return { ok: false, reason: "bad length" };
  if (path.includes("\0")) return { ok: false, reason: "NUL byte" };
  if (path !== path.normalize("NFC")) return { ok: false, reason: "not NFC" };
  if (path.includes("\\")) return { ok: false, reason: "backslash" };
  if (path.startsWith("/") || /^[a-zA-Z]:/.test(path)) return { ok: false, reason: "absolute path" };
  const segments = path.split("/");
  if (segments.some((s) => s === "" || s === "." || s === "..")) return { ok: false, reason: "empty, . or .. segment" };
  if (WRITE_DENY.some((re) => re.test(path))) return { ok: false, reason: "denied path" };
  if (!WRITE_ALLOW.some((re) => re.test(path))) return { ok: false, reason: "not in allow-list" };
  return { ok: true };
}

export function checkProposal(files: ProposedFile[]): Verdict {
  if (!Array.isArray(files) || files.length === 0) return { ok: false, reason: "no files" };
  if (files.length > LIMITS.maxFiles) return { ok: false, reason: "too many files" };
  const seen = new Set<string>();
  let total = 0;
  for (const f of files) {
    const v = checkPath(f.path);
    if (!v.ok) return { ok: false, reason: `${f.path}: ${v.reason}` };
    if (seen.has(f.path)) return { ok: false, reason: `${f.path}: duplicate` };
    seen.add(f.path);
    if (f.action === "delete") continue;
    if (typeof f.content !== "string") return { ok: false, reason: `${f.path}: missing content` };
    if (f.content.includes("\0")) return { ok: false, reason: `${f.path}: binary content` };
    const bytes = Buffer.byteLength(f.content, "utf8");
    if (bytes > LIMITS.maxFileBytes) return { ok: false, reason: `${f.path}: file too large` };
    total += bytes;
  }
  if (total > LIMITS.maxTotalBytes) return { ok: false, reason: "proposal too large" };
  return { ok: true };
}
