---
name: automated-testing
description: "Write Vitest unit and function tests and Playwright end-to-end tests with mocks, never real Claude calls. Use when adding features or fixing bugs."
user-invocable: false
metadata:
  roster-id: S27
  used-by: "agent-console-engineer, qa-engineer, frontend-engineer"
---
# Automated testing

- Unit (Vitest): allow-list, path normalization, cookie signing, model resolution, agent parsing, schemas, budget.
- Function: import the handler, call with a `Request`, assert status/body; mock `@anthropic-ai/sdk`, GitHub fetches and Blobs.
- E2E (Playwright, `--trace off` unless debugging): login, library, search, downloads, offline (`context.setOffline(true)`), install UI, console flows with `page.route()` serving recorded SSE.
- **Never call the real Claude API or push to GitHub in tests.**
- Write the failing test first for bugs; one behavior per test; no sleeps (use waits on conditions).
- Must-have security and long-job cases are listed in `docs/05`.
