# Astro content collections

Source: https://docs.astro.build/en/guides/content-collections/ (read 2026-11-29; the docs site ran Astro v7)

## Defining collections
"All of your build-time content collections are defined in a special `src/content.config.ts` file … using `defineCollection()`, and then a single `collections` object is exported."
```ts
import { defineCollection, reference } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const blog = defineCollection({
  loader: glob({ base: './content/blog', pattern: '**/*.md' }),
  schema: z.object({
    title: z.string(),
    pubDate: z.coerce.date(),
    related: z.array(reference('blog')).default([]),
  }),
});
export const collections = { blog };
```
- `glob()` reads Markdown, MDX, Markdoc, JSON, YAML or TOML from anywhere on disk. It needs a `pattern` (micromatch) and a `base`. `file()` reads a single data file.
- "If you choose to use a schema, then every frontmatter or data property … must be defined using a Zod data type." **Invalid front matter fails the build**, and that's our content gate.
- `reference('collection')` stores `{ collection, id }`. Resolve with `getEntry()` or `getEntries()`.
- Unsupported: custom image checks via `image().refine()`.

## Querying and rendering
```astro
---
import { getCollection, render } from 'astro:content';
export async function getStaticPaths() {
  const posts = await getCollection('blog');
  return posts.map(post => ({ params: { id: post.id }, props: { post } }));
}
const { post } = Astro.props;
const { Content } = await render(post);
---
<h1>{post.data.title}</h1>
<Content />
```
- Type a prop with `CollectionEntry<'blog'>`.

## Our use
- One collection per type (`blog`, `articles`, `trainings`, `resources`), all from `./content/<type>/`.
- The schema implements every required field from `docs/01`, shared with `_lib/schemas.ts`.
- Also generate `/content/index.json` from `getCollection()` in an endpoint file (`src/pages/content/index.json.ts`, static).
