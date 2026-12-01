// The content schema from docs/01, ported from knowledge/frontend-engineer/examples/content-schema.mts.
// Used by src/content.config.ts (so `astro build` fails on invalid front matter) AND by
// netlify/functions/_lib/content-check.ts (so propose_changes rejects the same things). ADR 0004 section 5.
// Framework-free on purpose: imports only the root `zod` package (astro/zod re-exports the same
// instance), nothing from astro or astro:content, so esbuild can bundle it into a Netlify Function.
import { z } from "zod";

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "lowercase words joined by hyphens");

const shared = {
  title: z.string().min(3).max(90),
  // Optional: a word or phrase inside `title` that the item page shows in italic (editorial headline). Never changes the title.
  title_em: z.string().min(1).max(60).optional(),
  slug,
  summary: z.string().min(20).max(160),
  outcome: z.string().min(10).max(200),
  topics: z.array(z.string()).min(1).max(5),
  level: z.enum(["start", "grow", "scale"]),
  minutes: z.number().int().min(1).max(60),
  access: z.enum(["public", "members"]),
  published: z.coerce.date(),
  updated: z.coerce.date().optional(),
  next_step: z.object({ label: z.string().min(3).max(60), href: z.string().regex(/^(\/|https:\/\/)/) }).strict(),
  related: z.array(slug).max(6).default([]),
  reflection_prompt: z.string().max(200).optional(),
  takeaways: z.array(z.string().max(160)).min(3).max(5),
  hero_image: z.string().optional(),
  hero_alt: z.string().max(200).optional(),
};

const heroNeedsAlt = (d: { hero_image?: string; hero_alt?: string }) => !d.hero_image || (!!d.hero_alt && d.hero_alt.length > 0);
const titleEmInTitle = (d: { title: string; title_em?: string }) => !d.title_em || d.title.includes(d.title_em);
const titleEmIssue = { message: "title_em must be a word or phrase that appears inside title", path: ["title_em"] };
const heroAltIssue = { message: "hero_alt is required when hero_image is set", path: ["hero_alt"] };

export const blogSchema = z
  .object({ type: z.literal("blog"), ...shared, author: z.string() })
  .strict()
  .refine(heroNeedsAlt, heroAltIssue)
  .refine(titleEmInTitle, titleEmIssue);

export const articleSchema = z
  .object({ type: z.literal("article"), ...shared, sources: z.array(z.string().url()).default([]) })
  .strict()
  .refine(heroNeedsAlt, heroAltIssue)
  .refine(titleEmInTitle, titleEmIssue);

export const trainingSchema = z
  .object({
    type: z.literal("training"),
    ...shared,
    series: slug,
    lesson: z.number().int().min(1),
    action_steps: z.array(z.string()).min(1).max(7),
    review_after_days: z.array(z.number().int().positive()).default([2, 7, 30]),
  })
  .strict()
  .refine(heroNeedsAlt, heroAltIssue)
  .refine(titleEmInTitle, titleEmIssue);

export const resourceSchema = z
  .object({
    type: z.literal("resource"),
    ...shared,
    file: z.string().regex(/^\/files\/[a-z0-9-]+\.(pdf|docx|xlsx)$/),
    file_type: z.enum(["pdf", "docx", "xlsx"]),
    file_size_kb: z.number().int().positive(),
    offline: z.boolean().default(false),
    used_in: z.array(slug).default([]),
  })
  .strict()
  .refine(heroNeedsAlt, heroAltIssue)
  .refine(titleEmInTitle, titleEmIssue)
  .refine((d) => d.file.endsWith(`.${d.file_type}`), { message: "file extension must match file_type", path: ["file"] });

export type ContentFolder = "blog" | "articles" | "trainings" | "resources";
export type ContentType = "blog" | "article" | "training" | "resource";

/** Schema per content folder (the folder name under content/). */
export const schemasByFolder = {
  blog: blogSchema,
  articles: articleSchema,
  trainings: trainingSchema,
  resources: resourceSchema,
} as const;

export const folderForType: Record<ContentType, ContentFolder> = {
  blog: "blog",
  article: "articles",
  training: "trainings",
  resource: "resources",
};

export const CONTENT_FOLDERS = Object.keys(schemasByFolder) as ContentFolder[];

export function isContentFolder(name: string): name is ContentFolder {
  return Object.prototype.hasOwnProperty.call(schemasByFolder, name);
}

/** Schema lookup by folder name; undefined for an unknown folder. */
export function schemaForFolder(folder: string) {
  return isContentFolder(folder) ? schemasByFolder[folder] : undefined;
}

/** Flatten a zod error into readable, field-named messages, e.g. "outcome: Invalid input: expected string, received undefined". */
export function formatSchemaIssues(error: { issues: ReadonlyArray<{ path: ReadonlyArray<PropertyKey>; message: string; code?: string; keys?: string[] }> }): string[] {
  return error.issues.map((i) => {
    const field = i.path.length ? i.path.map(String).join(".") : "(front matter)";
    const extra = i.code === "unrecognized_keys" && i.keys?.length ? ` (${i.keys.join(", ")})` : "";
    return `${field}: ${i.message}${extra}`;
  });
}

/** Validate front matter for a folder. Returns data, or a list of field-named errors. */
export function validateFrontMatter(
  folder: string,
  data: unknown,
): { success: true; data: unknown } | { success: false; errors: string[] } {
  const schema = schemaForFolder(folder);
  if (!schema) return { success: false, errors: [`folder: unknown content folder "${folder}" (expected ${CONTENT_FOLDERS.join(", ")})`] };
  const r = schema.safeParse(data);
  return r.success ? { success: true, data: r.data } : { success: false, errors: formatSchemaIssues(r.error) };
}

/** The slug rule (Atlas, Wave 3): slug must equal the file name without .md. Returns an error string or null. */
export function slugMatchesFileName(slugValue: unknown, fileName: string): string | null {
  const stem = fileName.replace(/^.*\//, "").replace(/\.md$/, "");
  return slugValue === stem ? null : `slug: must equal the file name "${stem}" (got ${JSON.stringify(slugValue)})`;
}
