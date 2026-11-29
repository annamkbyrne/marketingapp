// Content collections: one per type, all read from ./content/<type>/ (content/_templates is not loaded).
// Invalid front matter fails the build. Schemas live in src/lib/content-schema.ts.
import { defineCollection } from "astro:content";
import { glob } from "astro/loaders";
import { articleSchema, blogSchema, resourceSchema, trainingSchema } from "./lib/content-schema";

const make = (dir: string, schema: any) => defineCollection({ loader: glob({ base: `./content/${dir}`, pattern: "**/*.md" }), schema });

export const collections = {
  blog: make("blog", blogSchema),
  articles: make("articles", articleSchema),
  trainings: make("trainings", trainingSchema),
  resources: make("resources", resourceSchema),
};
