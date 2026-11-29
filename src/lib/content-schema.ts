// The content schema from docs/01, ported from knowledge/frontend-engineer/examples/content-schema.mts.
// Used by src/content.config.ts, so `astro build` fails on invalid front matter.
// Uses astro/zod so the schema instances match the ones Astro validates with.
import { z } from "astro/zod";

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

const heroNeedsAlt = (d: { hero_image?: string; hero_alt?: string }) => !d.hero_image || (!!d.hero_alt && d.hero_alt.length > 0);
const heroAltIssue = { message: "hero_alt is required when hero_image is set", path: ["hero_alt"] };

export const blogSchema = z.object({ type: z.literal("blog"), ...shared, author: z.string() }).strict().refine(heroNeedsAlt, heroAltIssue);

export const articleSchema = z
  .object({ type: z.literal("article"), ...shared, sources: z.array(z.string().url()).default([]) })
  .strict()
  .refine(heroNeedsAlt, heroAltIssue);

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
  .refine(heroNeedsAlt, heroAltIssue);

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
  .refine((d) => d.file.endsWith(`.${d.file_type}`), { message: "file extension must match file_type", path: ["file"] });
