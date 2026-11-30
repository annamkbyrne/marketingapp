// scripts/scan-secrets.mjs: fail if a real secret value appears in dist/ (default) or the repo (--repo).
// Owner: netlify-engineer. Usage: node scripts/scan-secrets.mjs [--repo] [dir ...]
// Looks for key VALUES, not bare prefixes (supabase-js ships the string "sb_secret_" in its own prefix check).
// Findings print rule, file and line only, never the matched text.
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
const ENV_NAMES = ["ANTHROPIC_API_KEY", "GITHUB_TOKEN", "SESSION_SECRET", "SUPABASE_SERVICE_ROLE_KEY", "SUPABASE_SECRET_KEY", "INTERNAL_SECRET", "MEMBER_PASSWORD_HASH"];

const RULES = [
  { id: "anthropic-key", re: /sk-ant-[A-Za-z0-9_-]{20,}/g },
  { id: "github-fine-grained-token", re: /github_pat_[A-Za-z0-9_]{20,}/g },
  { id: "supabase-secret-key", re: /sb_secret_[A-Za-z0-9_-]{16,}/g },
  // Env var NAME followed by "=" and a value (not a placeholder like <...>, $VAR, quotes or whitespace).
  { id: "env-assignment", re: new RegExp(`\\b(?:${ENV_NAMES.join("|")})=[^\\s"'<$\`{(]`, "g") },
];
const JWT_RE = /eyJ[A-Za-z0-9_-]{5,}\.(eyJ[A-Za-z0-9_-]{5,})\.[A-Za-z0-9_-]{5,}/g;

// Obvious placeholders (.env.example, test fixtures) are not secrets.
const PLACEHOLDER = /replace-me|not-a-real|your-key-here|changeme/i;

export function scanText(text) {
  const hits = [];
  const lineOf = (i) => text.slice(0, i).split("\n").length;
  const lineText = (i) => text.slice(text.lastIndexOf("\n", i - 1) + 1, text.indexOf("\n", i) === -1 ? undefined : text.indexOf("\n", i));
  for (const { id, re } of RULES) for (const m of text.matchAll(re)) if (!PLACEHOLDER.test(lineText(m.index))) hits.push({ rule: id, line: lineOf(m.index) });
  for (const m of text.matchAll(JWT_RE)) {
    try {
      if (JSON.parse(Buffer.from(m[1], "base64url").toString("utf8"))?.role === "service_role") hits.push({ rule: "supabase-service-role-jwt", line: lineOf(m.index) });
    } catch { /* not a JWT payload */ }
  }
  return hits;
}

const SKIP_DIRS = new Set(["node_modules", ".git", ".netlify", "dist", "test-results", "playwright-report", ".astro"]);
const BINARY = /\.(png|jpe?g|gif|webp|avif|ico|woff2?|ttf|otf|pdf|zip|gz|br|wasm|pagefind|pf_\w+|pf_meta)$/i;

function* walk(dir, skip) {
  for (const d of fs.readdirSync(dir, { withFileTypes: true })) {
    if (d.isDirectory()) { if (!skip.has(d.name)) yield* walk(path.join(dir, d.name), skip); }
    else if (d.isFile() && !BINARY.test(d.name)) yield path.join(dir, d.name);
  }
}

export function scanDir(dir, { skip = new Set() } = {}) {
  const out = [];
  let files = 0;
  for (const f of walk(dir, skip)) {
    if (fs.statSync(f).size > 20 * 1024 * 1024) continue;
    files++;
    for (const h of scanText(fs.readFileSync(f, "utf8"))) out.push({ ...h, file: path.relative(ROOT, f) });
  }
  return { hits: out, files };
}

if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const args = process.argv.slice(2);
  const repo = args.includes("--repo");
  const dirs = args.filter((a) => !a.startsWith("--")).map((a) => path.resolve(a));
  if (dirs.length === 0) dirs.push(repo ? ROOT : path.join(ROOT, "dist"));
  let bad = 0, scanned = 0;
  for (const dir of dirs) {
    if (!fs.existsSync(dir)) { console.error(`[scan:secrets] ${path.relative(ROOT, dir) || "."} does not exist (run the build first)`); process.exit(2); }
    const { hits, files } = scanDir(dir, { skip: repo ? SKIP_DIRS : new Set(["node_modules"]) });
    scanned += files;
    for (const h of hits) console.error(`[scan:secrets] ${h.rule} at ${h.file}:${h.line}`);
    bad += hits.length;
  }
  if (bad) { console.error(`[scan:secrets] FAILED: ${bad} possible secret(s). Values are not printed.`); process.exit(1); }
  console.log(`[scan:secrets] ok: ${scanned} files, no secrets found`);
}
