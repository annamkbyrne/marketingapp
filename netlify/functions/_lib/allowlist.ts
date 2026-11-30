// _lib/allowlist.ts: the Agent Console write allow-list (docs/04 §4.4; rules by Rook, applied by Quinn).
// Started from knowledge/security-expert/examples/allowlist.mts, then:
// - Rook S1 (fix round): WRITE_ALLOW is ONLY content/(blog|articles|trainings|resources)/<slug>.md, built from
//   WRITABLE_FOLDERS. docs/guides/, src/styles/ and docs/*.md are NOT writable. The wording the agent sees
//   (CONSOLE_PREAMBLE in agents.ts, the propose_changes error in agent-chat.mts) comes from WRITABLE_DESCRIPTION
//   below, so the rule and its description can't drift apart (Arlo L4).
// - Rook §3.8: deny src/pages/agents, knowledge/, src/lib|scripts, executable/markup extensions; flag risky content.
// - Arlo L1: the READ rules for list_files / read_file live here too (checkReadPath, checkReadPrefix).
// Run checkProposal in propose_changes AND again in proposal-approve on the STORED files.
// Changes to this file need security-expert sign-off and go through a reviewed commit (it is itself denied).

/** The content folders agents may write to. Must equal CONTENT_FOLDERS in src/lib/content-schema.ts (tested). */
export const WRITABLE_FOLDERS = ["blog", "articles", "trainings", "resources"] as const;

const SLUG_MD = "[a-z0-9]+(-[a-z0-9]+)*\\.md";

export const WRITE_ALLOW: readonly RegExp[] = [new RegExp(`^content\\/(${WRITABLE_FOLDERS.join("|")})\\/${SLUG_MD}$`)];

/** The one human-readable statement of the write rule, e.g. "content/(blog|articles|trainings|resources)/<slug>.md". */
export const WRITABLE_PATTERN = `content/(${WRITABLE_FOLDERS.join("|")})/<slug>.md`;
export const WRITABLE_DESCRIPTION =
  `Only Markdown files named ${WRITABLE_PATTERN} can be written: ${WRITABLE_FOLDERS.map((f) => `content/${f}/`).join(", ")}, ` +
  "directly in the folder (no subfolders), with a lowercase, hyphenated <slug>. Everything else is refused.";

/** Belt and braces: checked BEFORE the allow-list, so widening an allow rule later can't open these. */
export const WRITE_DENY: readonly RegExp[] = [
  /^netlify\//, /^netlify\.toml$/, /^\.github\//, /^\.claude\//, /^knowledge\//,
  /^src\//, /^src\/pages\/agents(\/|$)/, /^src\/pages\/console\//, /^src\/(lib|scripts|console|styles)\//,
  /^public\//, /^scripts\//, /^tests?\//, /^dist\//, /^node_modules\//,
  /^package(-lock)?\.json$/, /^(pnpm-lock\.yaml|yarn\.lock|bun\.lockb?)$/, /^\.npmrc$/, /^\.nvmrc$/, /^\.node-version$/,
  /^(astro|vite|vitest|playwright|svelte|tailwind|postcss)\.config\./, /^tsconfig(\..+)?\.json$/,
  /^\.git(ignore|attributes|modules)?(\/|$)/, /^CLAUDE\.md$/, /^README\.md$/,
  /^docs\/(README|expert-roster|agent-brains|content-plan|0\d-[a-z0-9-]+)\.md$/, /^docs\/(adr|security|design)\//,
  /^docs\/guides\//, // Rook S1: owner guides are reviewed docs, not agent-writable
  /^docs\//, // Rook R5: nothing under docs/ is agent-writable (the specific rules above stay for clarity)
  /(^|\/)\.env/, /(^|\/)\./, // no dotfiles or dot-directories anywhere
  /\.(m?js|cjs|ts|mts|cts|tsx|jsx|astro|html?|svg|css|json|toml|ya?ml|sh)$/i,
];

export const LIMITS = { maxFiles: 20, maxFileBytes: 200 * 1024, maxTotalBytes: 1024 * 1024, maxPathLength: 200 } as const;

export type ProposedFile = { path: string; action: "create" | "update" | "delete"; content?: string };
export type Verdict = { ok: true } | { ok: false; reason: string };

export function checkPath(path: string): Verdict {
  if (typeof path !== "string" || path.length === 0 || path.length > LIMITS.maxPathLength) return { ok: false, reason: "bad length" };
  if (path.includes("\0")) return { ok: false, reason: "NUL byte" };
  if (path !== path.normalize("NFC")) return { ok: false, reason: "not NFC" };
  if (path.includes("\\")) return { ok: false, reason: "backslash" };
  if (/[\u0000-\u001f\u007f]/.test(path)) return { ok: false, reason: "control character" };
  if (path.startsWith("/") || /^[a-zA-Z]:/.test(path)) return { ok: false, reason: "absolute path" };
  const segments = path.split("/");
  if (segments.some((s) => s === "" || s === "." || s === "..")) return { ok: false, reason: "empty, . or .. segment" };
  if (WRITE_DENY.some((re) => re.test(path))) return { ok: false, reason: "denied path" };
  if (!WRITE_ALLOW.some((re) => re.test(path))) return { ok: false, reason: "not in allow-list" };
  return { ok: true };
}

// ---------------------------------------------------------------- content safety (Rook §3.8 item 5)

/** Hard reject: script tags in Markdown would run on the same origin as the console token (T1). */
const MD_REJECT: readonly { re: RegExp; label: string }[] = [{ re: /<\s*script\b/i, label: "<script>" }];

/**
 * Rook S6 + R3: characters that render differently from how they read (Trojan Source bidi controls), or not at all:
 * soft hyphen, Arabic letter mark, Mongolian vowel separator, zero-width and directional marks, word joiner and
 * invisible operators (U+2060-2064), bidi isolates, BOM, and Unicode TAG characters (U+E0000-E007F, "ASCII
 * smuggling": text the owner can't see but the next agent reading the file can). ZWJ inside emoji also matches;
 * acceptable for a warning. Not global (no /g), so .test() has no lastIndex state.
 */
export const INVISIBLE_CHARS = /[\u00AD\u061C\u180E\u200B-\u200F\u202A-\u202E\u2060-\u2064\u2066-\u2069\uFEFF]|[\u{E0000}-\u{E007F}]/u;

/** Warnings shown to the owner in the diff view. They don't block, but the owner must see them. */
const MD_WARN: readonly { re: RegExp; label: string }[] = [
  { re: /<\s*iframe\b/i, label: "<iframe>" },
  { re: /<\s*object\b/i, label: "<object>" },
  { re: /<\s*embed\b/i, label: "<embed>" },
  { re: /<\s*meta\b/i, label: "<meta>" },
  { re: /<\s*link\b/i, label: "<link>" },
  { re: /<\s*base\b/i, label: "<base>" },
  { re: /<\s*form\b/i, label: "<form>" },
  { re: /<\s*style\b/i, label: "<style>" },
  { re: /\son[a-z]+\s*=/i, label: "inline event handler (on...=)" },
  { re: /javascript\s*:/i, label: "javascript: link" },
  { re: /data\s*:\s*text\/html/i, label: "data:text/html link" },
  // Rook S6: text that renders differently from how it reads (Trojan Source style) or hides content.
  { re: INVISIBLE_CHARS, label: "invisible or bidi characters" },
];

export function scanContent(content: string): { reject: string | null; warnings: string[] } {
  const hit = MD_REJECT.find((r) => r.re.test(content));
  return { reject: hit ? hit.label : null, warnings: MD_WARN.filter((w) => w.re.test(content)).map((w) => w.label) };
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
    const bytes = Buffer.byteLength(f.content, "utf8");
    if (bytes > LIMITS.maxFileBytes) return { ok: false, reason: `${f.path}: file too large` };
    const scan = scanContent(f.content);
    if (scan.reject) return { ok: false, reason: `${f.path}: contains ${scan.reject}` };
    total += bytes;
  }
  if (total > LIMITS.maxTotalBytes) return { ok: false, reason: "proposal too large" };
  return { ok: true };
}

// ---------------------------------------------------------------- read rules (list_files, read_file; Arlo L1)

/** Agents may READ (never write) text files under these prefixes. knowledge/ is already in the prompt. */
export const READ_PREFIXES: readonly string[] = ["content/", "docs/"];
export const READ_EXT = /\.(md|txt|json|ya?ml|csv)$/i;
/** Never readable, whatever the prefix says (defense in depth). The only copy: github.ts imports it from here. */
export const READ_DENY: readonly RegExp[] = [/(^|\/)\.env/, /\.(pem|key)$/i, /(^|\/)\./];
/** Plain path characters only, so a path can be quoted in a tool result without escaping. */
const READ_CHARS = /^[A-Za-z0-9._\/-]+$/;

function basicPathProblems(path: string): string | null {
  if (typeof path !== "string" || path.length === 0 || path.length > LIMITS.maxPathLength) return "bad length";
  if (!READ_CHARS.test(path)) return "unsupported characters";
  if (path.startsWith("/")) return "absolute path";
  if (path.split("/").some((s) => s === "." || s === "..")) return ". or .. segment";
  return null;
}

/** read_file: a text file under content/ or docs/. */
export function checkReadPath(path: string): Verdict {
  const bad = basicPathProblems(path);
  if (bad) return { ok: false, reason: bad };
  if (path.split("/").some((s) => s === "")) return { ok: false, reason: "empty segment" };
  if (!READ_PREFIXES.some((p) => path.startsWith(p))) return { ok: false, reason: "not readable" };
  if (!READ_EXT.test(path)) return { ok: false, reason: "not a text file" };
  if (READ_DENY.some((re) => re.test(path))) return { ok: false, reason: "denied path" };
  return { ok: true };
}

/** list_files: a folder prefix under content/ or docs/ ("content/" itself is fine). */
export function checkReadPrefix(prefix: string): Verdict {
  const bad = basicPathProblems(prefix);
  if (bad) return { ok: false, reason: bad };
  if (!READ_PREFIXES.some((p) => prefix.startsWith(p))) return { ok: false, reason: "not readable" };
  if (READ_DENY.some((re) => re.test(prefix))) return { ok: false, reason: "denied path" };
  return { ok: true };
}
