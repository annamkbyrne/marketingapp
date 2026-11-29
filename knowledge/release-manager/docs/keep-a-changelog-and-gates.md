# Changelog format and release gates

Sources:
- https://keepachangelog.com/en/1.1.0/ (format convention; checked 2026-11-29)
- Project gates: `docs/05-testing-and-accessibility.md`, `.claude/skills/quality-gates-and-signoff/SKILL.md`

## Keep a Changelog (convention)
- The file is `CHANGELOG.md`, newest first, with an `## [Unreleased]` section at the top.
- Group entries under **Added, Changed, Deprecated, Removed, Fixed, Security**.
- Write changelogs for humans. Don't dump git logs. Give each release a date (ISO 8601, `YYYY-MM-DD`).

## Release gate (must all be true)
| Gate | Evidence | From |
|---|---|---|
| Build green on Netlify | deploy id | netlify-engineer |
| Vitest + Playwright green | command output | qa-engineer |
| Security sign-off (if functions, auth, headers, allow-list or token changed) | findings list, "checked:" | security-expert |
| Accessibility sign-off (if UI changed) | axe + manual pass notes | accessibility-specialist |
| Device checklist (if manifest, SW or install changed) | device, OS, result | qa-engineer / mobile-pwa-expert |
| Rollback target identified | previous deploy id | release-manager |

## Console Approve (lightweight gate)
Diff read in full; every path inside the allow-list; content schema passes; the build succeeds; previous deploy id noted.
