// Worked example: the Agent Console write allow-list (docs/04 §4.4). A teaching copy, not the real file.
// The shipped rule lives in netlify/functions/_lib/allowlist.ts; it has more deny entries, a content scan and read rules.
// Run the check in propose_changes AND again in proposal-approve, on the stored files.
//
// The rule: agents may write ONLY content/(blog|articles|trainings|resources)/<slug>.md
// (directly in the folder, lowercase hyphenated slug). Everything else is refused: src/, docs/ (including
// docs/guides), knowledge/, .claude/, netlify/, .github/, netlify.toml, package.json and so on.

export const WRITABLE_FOLDERS = ["blog", "articles", "trainings", "resources"] as const;
const SLUG_MD = "[a-z0-9]+(-[a-z0-9]+)*\\.md";

// One allow rule. Anything not matching it is refused, so new folders are closed by default.
export const WRITE_ALLOW: readonly RegExp[] = [new RegExp(`^content\\/(${WRITABLE_FOLDERS.join("|")})\\/${SLUG_MD}$`)];

// Belt and braces, checked BEFORE the allow rule: if someone widens WRITE_ALLOW later, these stay closed.
export const WRITE_DENY: readonly RegExp[] = [
  /^netlify\//, /^netlify\.toml$/, /^\.github\//, /^\.claude\//, /^knowledge\//,
  /^src\//, /^docs\//, /^public\//, /^scripts\//,
  /^package(-lock)?\.json$/, /^(astro|vite)\.config\./,
  /(^|\/)\./, // no dotfiles or dot-directories anywhere (.env, .git, ...)
  /\.(m?js|cjs|ts|mts|tsx|jsx|astro|html?|svg|css|json|toml|ya?ml|sh)$/i, // nothing executable or markup
];

export const LIMITS = { maxFiles: 20, maxFileBytes: 200 * 1024, maxTotalBytes: 1024 * 1024, maxPathLength: 200 } as const;

export type ProposedFile = { path: string; action: "create" | "update" | "delete"; content?: string };
export type Verdict = { ok: true } | { ok: false; reason: string };

export function checkPath(path: string): Verdict {
  // 1. Reject odd input shapes before looking at the rules.
  if (typeof path !== "string" || path.length === 0 || path.length > LIMITS.maxPathLength) return { ok: false, reason: "bad length" };
  if (path.includes("\0")) return { ok: false, reason: "NUL byte" };
  if (path !== path.normalize("NFC")) return { ok: false, reason: "not NFC" }; // lookalike/combining characters
  if (path.includes("\\")) return { ok: false, reason: "backslash" };
  if (/[\u0000-\u001f\u007f]/.test(path)) return { ok: false, reason: "control character" };
  if (path.startsWith("/") || /^[a-zA-Z]:/.test(path)) return { ok: false, reason: "absolute path" };
  // 2. Traversal: any empty, "." or ".." segment.
  if (path.split("/").some((s) => s === "" || s === "." || s === "..")) return { ok: false, reason: "empty, . or .. segment" };
  // 3. Deny first, then allow. Percent-encoded tricks (%2e%2e, %2f) never match the slug pattern, because "%" is not allowed in it.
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
    if (typeof f !== "object" || f === null) return { ok: false, reason: "bad file entry" };
    if (f.action !== "create" && f.action !== "update" && f.action !== "delete") return { ok: false, reason: "bad action" };
    const v = checkPath(f.path);
    if (!v.ok) return { ok: false, reason: `${String(f.path).slice(0, 200)}: ${v.reason}` };
    if (seen.has(f.path)) return { ok: false, reason: `${f.path}: duplicate` };
    seen.add(f.path);
    if (f.action === "delete") continue;
    if (typeof f.content !== "string") return { ok: false, reason: `${f.path}: missing content` };
    if (f.content.includes("\0")) return { ok: false, reason: `${f.path}: binary content` };
    if (/<\s*script\b/i.test(f.content)) return { ok: false, reason: `${f.path}: contains <script>` }; // would run on the console's origin
    const bytes = Buffer.byteLength(f.content, "utf8");
    if (bytes > LIMITS.maxFileBytes) return { ok: false, reason: `${f.path}: file too large` };
    total += bytes;
  }
  if (total > LIMITS.maxTotalBytes) return { ok: false, reason: "proposal too large" };
  return { ok: true };
}
