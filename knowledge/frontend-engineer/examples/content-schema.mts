// Worked example: the content schema from docs/01 as zod. In the real repo this lives in
// netlify/functions/_lib/schemas.ts and src/content.config.ts imports it (Astro uses zod via "astro/zod"),
// so the build and propose_changes reject exactly the same things.
import { z } from "zod";
import { parse as parseYaml } from "yaml";

const slug = z.string().regex(/^[a-z0-9]+(-[a-z0-9]+)*$/, "lowercase words joined by hyphens");

const shared = {
  title: z.string().min(3).max(90),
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

const blog = z.object({ type: z.literal("blog"), ...shared, author: z.string() }).strict();
const article = z.object({ type: z.literal("article"), ...shared, sources: z.array(z.string().url()).default([]) }).strict();
const training = z.object({
  type: z.literal("training"), ...shared,
  series: slug, lesson: z.number().int().min(1),
  action_steps: z.array(z.string()).min(1).max(7),
  review_after_days: z.array(z.number().int().positive()).default([2, 7, 30]),
}).strict();
const resource = z.object({
  type: z.literal("resource"), ...shared,
  file: z.string().regex(/^\/files\/[a-z0-9-]+\.(pdf|docx|xlsx)$/),
  file_type: z.enum(["pdf", "docx", "xlsx"]), file_size_kb: z.number().int().positive(),
  offline: z.boolean().default(false), used_in: z.array(slug).default([]),
}).strict();

export const ContentItem = z.discriminatedUnion("type", [blog, article, training, resource])
  .refine((d) => !d.hero_image || (d.hero_alt && d.hero_alt.length > 0), { message: "hero_alt is required when hero_image is set", path: ["hero_alt"] })
  .refine((d) => d.type !== "resource" || d.file.endsWith(`.${d.file_type}`), { message: "file extension must match file_type", path: ["file"] });

export type ContentItem = z.infer<typeof ContentItem>;

/** Split a Markdown file into front matter + body and validate the front matter. */
export function parseContentFile(text: string) {
  const m = /^---\n([\s\S]*?)\n---\n([\s\S]*)$/.exec(text);
  if (!m) return { success: false as const, error: "Missing front matter between --- lines" };
  const result = ContentItem.safeParse(parseYaml(m[1]));
  return result.success
    ? { success: true as const, data: result.data, body: m[2] }
    : { success: false as const, error: result.error.issues.map((i) => `${i.path.join(".")}: ${i.message}`).join("; ") };
}
