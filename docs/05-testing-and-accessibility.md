# 5. Testing and accessibility

## Test layers

| Layer | Tool | What it covers | Runs |
|---|---|---|---|
| Unit | Vitest | Allow-list and path normalization, cookie signing/verification, model resolution, agent file parsing, front-matter schema, budget math | Every commit, < 10 s |
| Function | Vitest calling the exported handler with a `Request`, plus `netlify dev` for manual checks | Each function's auth, status codes, rate-limit config, error paths; GitHub and Claude **mocked** | Every commit |
| Content | Build (schema validation), link checker | Required fields, broken internal links, missing `hero_alt` | Every build (Netlify runs it on every deploy) |
| End-to-end | Playwright (Chromium + WebKit, phone viewports) | Real pages: login, library, search, downloads, offline, install UI, console flows with mocked APIs | Before merging; against Deploy Previews |
| Accessibility | `@axe-core/playwright` + manual screen reader passes | WCAG 2.2 AA (below) | Automated in E2E; manual before each release |
| PWA | Chrome DevTools → Application → Manifest (Installability), real devices | Install criteria, icons, standalone display, service worker update | Before each release |
| Performance | Lighthouse (performance, accessibility, best practices), WebPageTest optional | Load on a mid-range phone, 4G | Before each release |

**Note**: Lighthouse 12 removed its PWA category. Check installability in Chrome DevTools (Application → Manifest → Installability names any failing condition) and test offline and caching with Playwright. An already-installed app never prompts again, so test install in a fresh browser profile.

## Must-have tests

### Security (unit + function)

- `propose_changes` and `proposal-approve` reject: `../x`, `/etc/passwd`, `content/blog/../../netlify.toml`, `content\\blog\\x.md`, `netlify/functions/agent-chat.mts`, `.github/workflows/x.yml`, `.claude/agents/x.md`, `package.json`, a 300 KB file, 21 files, a symlink mode, non-UTF-8 bytes.
- `proposal-approve` uses the **stored** proposal, ignores any file content in the request body, and returns 409 on a second approve.
- Approve with a moved `main` (mock ref update failure) → `conflict`, no commit.
- Every console endpoint returns 401 without the admin cookie, 403 with a wrong `Origin` or missing CSRF token, and 401 with a **member** cookie.
- `agent-run` rejects calls without `x-internal-secret`.
- Agent file with `model: claude-some-other-model` → rejected; `model: sonnet` → `claude-sonnet-5-5`.
- Search the built `dist/` for `sk-ant-`, `github_pat_`, and the env var names: the build must contain none of them (cheap, catches mistakes).
- Budget: when today's usage exceeds `DAILY_TOKEN_BUDGET`, chat and job return 429.

### Long jobs (function)

- Background job resumes from the saved conversation when invoked a second time with the same job id (simulates Netlify's retry).
- Job stops at its deadline with `status: paused` (use a fake clock).
- Chat sends `handoff` when the deadline passes mid-loop.

### Claude API in tests

**Never call the real Claude API in automated tests** (cost and flakiness). Mock the SDK client in unit/function tests; in Playwright, intercept `/api/agent-chat` with `page.route()` and return a recorded SSE stream. Keep one manual "smoke" checklist that uses the real key on a Deploy Preview.

### PWA and offline (Playwright)

```ts
test("library works offline after first visit", async ({ page, context }) => {
  await page.goto("/library/");
  await page.evaluate(() => navigator.serviceWorker.ready);
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
});
```

Also: manifest is linked on every page and has the required members (doc 2); `/api/*` responses are never in Cache Storage; an unvisited page offline shows `/offline/`; "Save for offline" puts a file in the `downloads` cache; a new service worker shows the "new version" prompt and doesn't take over until tapped.

### Real devices (manual, before each release)

- **iPhone (Safari, current iOS)**: Share → Add to Home Screen, icon and name correct, opens standalone, safe areas respected, our "how to install" hint shows in Safari and hides in the installed app, offline reading works, login persists.
- **Android (Chrome)**: our Install button appears after engagement, installs as an app (WebAPK), install prompt shows description and screenshots, offline works.

## Accessibility: WCAG 2.2 Level AA

Target **WCAG 2.2 AA**. Items that matter most for this app:

| Requirement | WCAG SC | In this app |
|---|---|---|
| Text contrast ≥ 4.5:1 (3:1 for large text and UI parts) | 1.4.3, 1.4.11 | Check theme colors in light and dark mode |
| Reflow at 320 CSS px, text resize to 200% | 1.4.10, 1.4.4 | Phone-first layout; no fixed heights on text containers |
| Images have alt text | 1.1.1 | `hero_alt` is a required field (doc 1); decorative images `alt=""` |
| Headings and landmarks | 1.3.1, 2.4.6 | One `h1` per page; `header`, `nav`, `main`, `footer`; lesson pages use ordered headings |
| Keyboard access, visible focus | 2.1.1, 2.4.7 | All controls reachable; strong focus ring |
| **Focus not obscured** | 2.4.11 (new in 2.2) | A sticky header or bottom nav must not cover the focused element: use `scroll-padding-top` / `scroll-padding-bottom` |
| **Target size ≥ 24 × 24 CSS px** | 2.5.8 (new in 2.2) | Bottom nav, filter chips, Approve/Reject, download buttons. Aim for 44 × 44 on touch |
| **Dragging alternatives** | 2.5.7 (new in 2.2) | If any reorder/drag UI is added, provide buttons too |
| **Accessible authentication** | 3.3.8 (new in 2.2) | Member and admin logins allow paste and password managers (`autocomplete="current-password"`); no cognitive tests or CAPTCHAs |
| **Consistent help** | 3.2.6 (new in 2.2) | "Help / contact" in the same place on every page |
| **Redundant entry** | 3.3.7 (new in 2.2) | Don't make users retype what they entered earlier in a flow |
| Status messages announced | 4.1.3 | "Saved for offline", "Committed", "Deploying", job progress use `role="status"` |
| Motion | 2.3.3 (AAA, but cheap) | Respect `prefers-reduced-motion` |
| Language | 3.1.1 | `<html lang="en">` |
| Downloadable files | 1.1.1, 1.3.1 | PDFs tagged with headings and alt text, or provide an accessible HTML version; show type and size in the link text ("Pricing worksheet, PDF, 240 KB") |
| Video in trainings | 1.2.2, 1.2.5 | Captions required; transcript recommended |

### Agent Console specifics

- **Streaming chat**: put the conversation in a list with each message labeled by speaker. Don't use `aria-live` on the streaming text (it would announce every token). Use one `role="status"` region that announces "Agent is replying…" and then "Reply complete" (and the reply itself can be read on demand). Provide a **Stop** button.
- **Agent list**: each agent is a card with its name as a heading, model and personality as text, and a "Chat with <name>" button.
- **Diff review**: render diffs as real text (not images), with added/removed lines marked by text prefixes or visually hidden labels ("added", "removed"), not color alone (SC 1.4.1). Provide a per-file summary list with links to each file's diff.
- **Approve / Reject**: real `<button>`s, clear labels ("Approve and commit 3 files"), a confirmation step that names the files, and focus moved to the result message afterwards.
- **Job progress**: a progress list updated in a `role="status"` region; announce only state changes (started, paused, done, error).

### Manual screen reader passes

- iOS VoiceOver in Safari and in the installed app.
- Android TalkBack in Chrome and in the installed app.
- Desktop: NVDA + Firefox or VoiceOver + Safari for the console.

## CI suggestion

Netlify already runs the build (with schema validation) on every push. Add a CI job (GitHub Actions, set up by the owner, since the agent token can't touch workflows) that runs `npm test` (Vitest) and `npx playwright test --trace off` on pull requests. The approve flow commits directly to `main`, so the Netlify build is the gate there: keep build-time validation strict.

## Sources

- W3C, WCAG 2.2: https://www.w3.org/TR/WCAG22/
- W3C, Understanding Target Size (Minimum): https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
- web.dev, install criteria: https://web.dev/articles/install-criteria
- PWA installability troubleshooting and Lighthouse 12 PWA category removal: https://pwa.directory/blog/why-is-my-pwa-not-installable
- MDN, Using Service Workers: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
- Playwright: https://playwright.dev/ ; axe-core for Playwright: https://github.com/dequelabs/axe-core-npm/tree/develop/packages/playwright
