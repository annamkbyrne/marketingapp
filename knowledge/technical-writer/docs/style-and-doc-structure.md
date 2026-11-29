# Writing style, documentation structure and changelogs

Sources (read 2026-11-29):
- https://developers.google.com/style/highlights (Google developer documentation style guide)
- https://diataxis.fr/
- https://keepachangelog.com/en/1.1.0/

## Google style highlights (quoted list)
- "Use second person: 'you' rather than 'we.'"
- "Use active voice: make clear who's performing the action."
- "Put conditions before instructions, not after."
- "Use sentence case for document titles and section headings."
- "Use numbered lists for sequences." "Use bulleted lists for most other lists." "Use description lists for pairs of related pieces of data."
- "Use serial commas."
- "Put code-related text in code font." "Put UI elements in bold."
- "Use unambiguous date formatting." We use `YYYY-MM-DD`.

## Diátaxis
"Diátaxis identifies four distinct needs, and four corresponding forms of documentation":
| Form | Serves | In this repo |
|---|---|---|
| Tutorials | learning by doing | (later) "Your first week with the Agent Console" |
| How-to guides | completing a task | `docs/guides/` (set env vars, create a token, roll back) |
| Technical reference | looking up facts | `knowledge/*/docs/`, API catalog |
| Explanation | understanding why | `docs/01`–`05`, ADRs |
Keep the forms apart. A how-to guide doesn't explain architecture. It links to the doc that does.

## Keep a Changelog
- "Changelogs are for humans." "The same types of changes should be grouped."
- Types: **Added, Changed, Deprecated, Removed, Fixed, Security**.
- "Keep an **Unreleased** section at the top to track upcoming changes."
- Use ISO 8601 dates (the recommended format).
