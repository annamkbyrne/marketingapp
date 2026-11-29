# Architecture decision records and the platform facts the design rests on

Sources (read 2026-11-29):
- https://adr.github.io/
- https://docs.netlify.com/build/functions/configuration/ , https://docs.netlify.com/build/functions/api/ , https://docs.netlify.com/build/functions/background-functions/
- https://docs.netlify.com/build/data-and-storage/netlify-blobs/
- https://docs.netlify.com/manage/routing/headers/
- https://docs.astro.build/en/guides/content-collections/

## ADRs (adr.github.io)
- "An **Architectural Decision (AD)** is a justified design choice that addresses a functional or non-functional requirement that is architecturally significant."
- "An **Architecturally Significant Requirement (ASR)** is a requirement that has a measurable effect on the architecture and quality of a software and/or hardware system."
- "An **Architectural Decision Record (ADR)** captures a single AD and its rationale … The collection of ADRs created and maintained in a project constitute its **decision log**."
- Common templates are Michael Nygard's (Context, Decision, Status, Consequences) and MADR. adr.github.io links a comparison of seven templates. We use the Nygard-style template in the `technical-writing-and-adrs` skill.

## Facts that constrain the design
| Fact | Value | Design consequence |
|---|---|---|
| Sync / streaming function limit | 60 s (streaming: 20 MB) | Chat turns stream, with a 45 s deadline and a hand-off to a job |
| Background function | 15 min, returns 202, retries after 1 and 2 min | Jobs save progress per turn so retries resume |
| Blobs consistency | eventual (≤ 60 s) by default; `strong` opt-in | `consistency: "strong"` for sessions, jobs, proposals |
| Custom headers | apply to static files only | Functions set their own `cache-control` and security headers |
| Code-based rate limits | 2 rules on Free/Personal | Spend them on login and chat |
| Env vars in `netlify.toml` | not visible to functions | Secrets set in the UI, Functions scope |
| Astro content schema | invalid front matter fails the build | The content schema is the publishing gate |

## Already decided (don't re-open without an ADR)
- Static front end + Netlify Functions, no other servers.
- Git-backed Markdown content, no CMS service in v1.
- Approve commits to `main` through the Git Data API, with a fine-grained token.
