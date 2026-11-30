// _lib/content-check.ts: front-matter validation for propose_changes (Arlo H1, ADR 0004 §5; owner: Quinn).
// The SAME schema the site build uses (src/lib/content-schema.ts, framework-free, bundled by esbuild), so a proposal
// that would break `astro build` is refused at propose time with field-named errors the agent can fix.
// Rules for create/update of content/<folder>/<stem>.md:
//   1. the file starts with a YAML front-matter block;
//   2. the front matter passes the folder's schema (type must match the folder);
//   3. slug === <stem>;
//   4. no OTHER content folder already has <stem>.md on main (and no two files in one proposal share a stem),
//      because the library URL is /library/<slug>/ whatever the folder.
// Model output is untrusted: YAML is parsed with alias and size limits, and nothing in it is executed.
import { parse as parseYaml } from "yaml";
import { CONTENT_FOLDERS, isContentFolder, slugMatchesFileName, validateFrontMatter } from "../../../src/lib/content-schema";

const CONTENT_PATH = /^content\/([a-z]+)\/([a-z0-9]+(?:-[a-z0-9]+)*)\.md$/;
const FRONT_MATTER = /^﻿?---\r?\n([\s\S]*?)\r?\n---[ \t]*(?:\r?\n|$)/;
const MAX_ERRORS = 12;

export type ContentTarget = { folder: string; stem: string };

/** content/<folder>/<stem>.md with a known content folder → { folder, stem }; anything else → null (not checked here). */
export function contentTarget(path: string): ContentTarget | null {
  const m = CONTENT_PATH.exec(path);
  return m && isContentFolder(m[1]) ? { folder: m[1], stem: m[2] } : null;
}

/** Parse the front-matter block. Errors are short and never echo the YAML back. */
export function parseFrontMatter(text: string): { ok: true; data: unknown } | { ok: false; error: string } {
  const m = FRONT_MATTER.exec(text);
  if (!m) return { ok: false, error: "front matter: the file must start with a --- block of YAML front matter, closed by ---" };
  try {
    const data = parseYaml(m[1], { maxAliasCount: 20, prettyErrors: false, uniqueKeys: true });
    if (!data || typeof data !== "object" || Array.isArray(data)) return { ok: false, error: "front matter: must be a YAML mapping of field: value lines" };
    return { ok: true, data };
  } catch (e) {
    const line = (e as { linePos?: { line: number }[] })?.linePos?.[0]?.line;
    return { ok: false, error: `front matter: not valid YAML${line ? ` (front matter line ${line})` : ""}` };
  }
}

/** Errors for one file's content (schema + slug rule). Empty array = valid. */
export function checkContentFile(path: string, content: string): string[] {
  const target = contentTarget(path);
  if (!target) return [];
  const fm = parseFrontMatter(content);
  if (!fm.ok) return [fm.error];
  const errors: string[] = [];
  const v = validateFrontMatter(target.folder, fm.data);
  if (!v.success) errors.push(...v.errors);
  const slugErr = slugMatchesFileName((fm.data as Record<string, unknown>).slug, path);
  if (slugErr) errors.push(slugErr);
  return errors.slice(0, MAX_ERRORS);
}

/**
 * Cross-folder slug collisions. `existing` is every path on main under content/ (from listFiles).
 * Returns one message per offending proposed file.
 */
export function slugCollisions(files: readonly { path: string; action: string }[], existing: readonly string[]): string[] {
  const out: string[] = [];
  const existingSet = new Set(existing);
  const deleted = new Set(files.filter((f) => f.action === "delete").map((f) => f.path));
  const proposedStems = new Map<string, string>();
  for (const f of files) {
    if (f.action === "delete") continue;
    const t = contentTarget(f.path);
    if (!t) continue;
    const prior = proposedStems.get(t.stem);
    if (prior && prior !== f.path) out.push(`${f.path}: slug "${t.stem}" is also used by ${prior} in this proposal. Each slug must be unique across ${CONTENT_FOLDERS.join(", ")}.`);
    proposedStems.set(t.stem, f.path);
    for (const folder of CONTENT_FOLDERS) {
      if (folder === t.folder) continue;
      const other = `content/${folder}/${t.stem}.md`;
      if (existingSet.has(other) && !deleted.has(other))
        out.push(`${f.path}: slug "${t.stem}" is already used by ${other}. Pick a different slug (and file name).`);
    }
  }
  return out;
}

/** Turn a list of problems into one is_error tool-result reason, capped in length. */
export function formatContentErrors(path: string, errors: readonly string[]): string {
  const text = `${path}: the front matter doesn't match the content schema for this folder. Fix these fields: ${errors.join("; ")}`;
  return text.length > 2000 ? `${text.slice(0, 1990)}...` : text;
}
