---
name: astro-static-builds
description: "Build the static site with Astro content collections, build-time schema validation and Pagefind search. Use when working on the build, content collections or search."
user-invocable: false
metadata:
  roster-id: S40
  used-by: "frontend-engineer, performance-engineer"
---
# Astro and static content builds

- Astro static output to `dist/`; content in `content/` as collections with a zod schema matching `docs/01` fields; build fails on invalid content.
- Generate `/content/index.json` (summary fields only, no members-only body text in public items).
- Search: `npx pagefind --site dist` after the build; load Pagefind UI only on `/search/`.
- Zero client JS by default; add islands only where needed (install button, progress, notes).
- `npm run build` = `astro build && pagefind --site dist`. Keep config in `astro.config.mjs` (not agent-writable from the console).
