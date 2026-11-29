---
name: input-validation-and-schemas
description: "Validate requests, tool inputs and content front matter with zod schemas. Use when defining an API body, a tool input, or the content model."
user-invocable: false
metadata:
  roster-id: S17
  used-by: "software-architect, security-expert, agent-console-engineer, qa-engineer"
---
# Input validation and schemas

- One zod schema per request body and per tool input, in `_lib/schemas.ts`; parse with `safeParse`, return 400 with a generic message on failure.
- Constrain everything: string lengths, enums, array sizes, number ranges, `.strict()` objects (no extra keys).
- Content schema (shared by the build and `propose_changes`): required `title`, `slug`, `type`, `summary` (≤160), `outcome`, `access`, `published`; `hero_alt` required when `hero_image` set; type-specific fields per `docs/01`.
- Tests: one valid case and several invalid cases per schema.
