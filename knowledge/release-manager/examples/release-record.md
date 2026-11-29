# Release record: 2026-12-03 (Agent Console v1)

**Release manager:** release-manager · **Commit:** `a1b2c3d` on `main` · **Deploy:** Netlify deploy `6750f0…` (published 14:12 UTC)
**Rollback target:** deploy `674ff2…` (the previous published deploy, verified as still available)

## Gates
| Gate | Result | Evidence | Reviewer |
|---|---|---|---|
| Netlify build | ✅ | Deploy log: build 48 s, content schema validated 14 items | netlify-engineer |
| Unit and function tests | ✅ | `npm test` → 86 passed, 0 failed | qa-engineer |
| E2E (Chromium, WebKit, phones) | ✅ | `npx playwright test --trace off` → 41 passed | qa-engineer |
| Security sign-off | ✅ | Checked: allow-list at propose and approve, 409 on double approve, `force: false`, CSP, no secrets in `dist/` | security-expert |
| Accessibility sign-off | ✅ (with 1 ticket) | axe clean; VoiceOver and TalkBack passes; ticket #12 (diff color) scheduled | accessibility-specialist |
| Device checklist | ✅ | iPhone 15 / iOS 18.1 Safari: install and offline OK. Pixel 8 / Android 15 Chrome: WebAPK install OK | mobile-pwa-expert |
| Performance | ✅ | Article: LCP 1.9 s, CLS 0.01, JS 18 KB (slow-4G lab profile) | performance-engineer |

## Post-release checks (15 min after publish)
- [x] Home, a library page and a download load on production.
- [x] Member login works. The console agent list loads.
- [x] Function logs: no 5xx, no runs near 60 s.

## Notes
- First release with direct-to-main Approve. Watch the next five Approves for conflicts.
