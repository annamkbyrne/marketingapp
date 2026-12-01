# 5. Testing and accessibility

## Test layers

| Layer | Tool | What it covers | Runs |
|---|---|---|---|
| Unit | Vitest | Allow-list and path normalization, bearer-token and role checks (Supabase mocked), model resolution, agent file parsing, front-matter schema, budget math | Every commit, < 10 s |
| Function | Vitest calling the exported handler with a `Request`, plus `netlify dev` for manual checks | Each function's auth, status codes, rate-limit config, error paths; GitHub and Claude **mocked** | Every commit |
| Content | Build (schema validation), link checker | Required fields, broken internal links, missing `hero_alt` | Every build (Netlify runs it on every deploy) |
| End-to-end | Playwright on Chromium: `pixel-7`, `iphone-13` (Chromium with the iPhone 13 viewport, not Safari) and `desktop` | Real pages and the real functions against the local mocks (`npm run dev:local`): site, search under the real CSP, PWA and offline, console flows, security, axe | Before merging; the release gate |
| Accessibility | `@axe-core/playwright` + manual screen reader passes | WCAG 2.2 AA (below) | Automated in E2E; manual before each release |
| PWA | Chrome DevTools → Application → Manifest (Installability), real devices | Install criteria, icons, standalone display, service worker update | Before each release |
| Performance | Lighthouse (performance, accessibility, best practices), WebPageTest optional | Load on a mid-range phone, 4G | Before each release |

**Note**: Lighthouse 12 removed its PWA category. Check installability in Chrome DevTools (Application → Manifest → Installability names any failing condition) and test offline and caching with Playwright. An already-installed app never prompts again, so test install in a fresh browser profile.

## Must-have tests

### Security (unit + function)

Unit and function tests (Vitest, `tests/unit/`):

- `propose_changes` and `proposal-approve` reject: `../x`, `/etc/passwd`, `content/blog/../../netlify.toml`, `content\\blog\\x.md`, `netlify/functions/agent-chat.mts`, `.github/workflows/x.yml`, `.claude/agents/x.md`, `package.json`, a 300 KB file, 21 files, a symlink mode, non-UTF-8 bytes.
- `proposal-approve` uses the **stored** proposal, ignores any file content in the request body, and returns 409 on a second approve.
- Approve with a moved `main` (mock ref update failure) gives `conflict` and no commit.
- Agent file with `model: claude-some-other-model` is rejected; `model: sonnet` resolves to `claude-sonnet-5-5`.
- Budget: when today's usage exceeds `DAILY_TOKEN_BUDGET`, chat returns 429.
- The full list of auth, Origin, order-of-checks, override and header cases is `docs/security/console-threat-model.md` §5. Quinn and Tess share it.

Browser and request tests (Playwright, `tests/e2e/security.spec.ts`, run against the local stack with mock Supabase, Claude and GitHub):

- Auth is a **bearer token** (the Supabase access token in the `Authorization` header). There is no admin cookie, no CSRF token and no member cookie. Every console endpoint (`/api/agents`, `/api/agent-chat`, `/api/proposals/:id`, `.../approve`, `.../reject`) returns **401** with `WWW-Authenticate: Bearer` and no token, and **403** with the member's token (a valid user without `app_metadata.role = "super_admin"`).
- Malformed credentials give 401: Basic auth, a junk bearer, a 5000-character bearer, a forged JWT that claims `super_admin` with a bad signature, an expired JWT. A token in `?access_token=` or in a cookie gives 401.
- Approve with a foreign `Origin`, with no `Origin`, or with `Sec-Fetch-Site: cross-site` gives 403, creates no commit and leaves the proposal `pending`.
- Approve ignores a body that carries file contents; the commit holds only the stored proposal's file.
- Every `/api` response (200, 401, 403, 405) has `cache-control: no-store`, `x-content-type-options: nosniff`, `frame-ancestors 'none'` in its CSP and **no** `access-control-*` header. `OPTIONS` gives 405. `/api/config` returns exactly `supabaseUrl` and `supabaseAnonKey`.
- Static pages carry the CSP from `netlify.toml` exactly, without `'unsafe-eval'` (`'wasm-unsafe-eval'` for Pagefind is allowed).
- The page never sends a request to `api.anthropic.com`, `api.github.com` or any other origin during a full sign-in, chat, propose, review and approve flow.
- `dist/` holds no `sk-ant-`, `github_pat_`, `ghp_`, `sb_secret_` or JWT values: `npm run scan:secrets` plus a value grep in the test.
- Model and diff text render as literal text (`<img onerror>` and `<script>` do not run).

### Long jobs (function)

ADR 0003 §6 has no background jobs in v1. These stay as the tests to write if jobs return. Today the deadline path is the `handoff` event.

- Background job resumes from the saved conversation when invoked a second time with the same job id (simulates Netlify's retry).
- Job stops at its deadline with `status: paused` (use a fake clock).
- Chat sends `handoff` when the deadline passes mid-loop.

### Claude API in tests

**Never call the real Claude API in automated tests** (cost and flakiness). Mock the SDK client in unit/function tests. The Playwright suite runs the real functions against `scripts/mock-services.mjs`, a fake Claude that streams SSE (and proposes an edit when the message contains "propose"). Use `page.route()` only to force one state, such as a 401, or a diff with a removed line (the fake Claude only appends lines). Keep one manual "smoke" checklist that uses the real key on a Deploy Preview.

### PWA and offline (Playwright, `tests/e2e/pwa.spec.ts`)

- `Page.getInstallabilityErrors` over CDP returns `[]`; the manifest has the members Chromium needs (192 and 512 icons, a maskable icon, `display: standalone`) and its icons load.
- The service worker is version `v2` and its `shell-v2` cache holds `/`, `/library/` and `/offline/`.
- Home and the Library reload offline after a first visit (`context.setOffline(true)`, then reload).
- A page never visited (`/how-it-works/`) shows `/offline/`.
- After a signed-in console session, Cache Storage holds nothing under `/api/`, `/agents/` or the `/supabase` auth proxy, and is not empty (so the check means something).

Not yet automated (no test exists, so none is claimed): "Save for offline" putting a file in the `downloads` cache, and the "new version" prompt that waits for a tap. Both are on the manual checklist below until a test is added.

### Real devices (manual, before each release)

The Playwright projects are Chromium only (`iphone-13` is Chromium with an iPhone-sized viewport, not Safari), so **nothing below is covered by automation**. Install prompts cannot be automated. Test install in a fresh profile or on a device that has never had the app. Record device, OS, browser, deploy id, date, tester and result for each run.

**Status of this checklist: NOT RUN.** No real device has been used for this build.

| # | iPhone (Safari, current iOS) | Result |
|---|---|---|
| 1 | Open the Deploy Preview in Safari. The "how to install" hint shows. | not run |
| 2 | Share, then Add to Home Screen. The icon and the name ("Solo Journal") are correct. | not run |
| 3 | Launch from the Home Screen: it opens standalone (no Safari bars) and the hint is hidden. | not run |
| 4 | Safe areas: the header, the tab bar and the sticky review actions clear the notch and the home indicator. | not run |
| 5 | Airplane mode: Home and the Library still open; an unvisited page shows the offline page. | not run |
| 6 | Library search works (type a word, see the list change). | not run |
| 7 | Console: sign in with email and password; the session persists after closing and reopening the app. | not run |
| 8 | Console: Google sign-in returns to `/agents/` with no `code=` in the address bar. | not run |
| 9 | Console: chat, review a proposal, and read the diff (markers visible, no horizontal scroll at the largest text size). | not run |
| 10 | VoiceOver: one pass over Home, a library item, and the console (agent list, chat status, review, confirm dialog). | not run |
| 11 | Text size at maximum and Reduce Motion on: nothing is cut off, no motion remains. | not run |

| # | Android (Chrome, current) | Result |
|---|---|---|
| 1 | Browse for about 30 seconds and tap once. The "Install the app" button appears. | not run |
| 2 | Install it: it installs as an app (WebAPK) and the install sheet shows the description and screenshots. | not run |
| 3 | The installed app launches standalone with the right icon, name and theme colour. | not run |
| 4 | Airplane mode: Home and the Library open; an unvisited page shows the offline page. | not run |
| 5 | Console: sign in, chat, review a proposal, and read the diff. | not run |
| 6 | Console: Google sign-in returns to `/agents/`. | not run |
| 7 | "Save for offline" on a resource, then open it in airplane mode. | not run |
| 8 | After a new deploy, the next page load online shows the new version; the new service worker takes over by itself and a "New version ready" toast offers a reload. | not run |
| 9 | TalkBack: one pass over Home, a library item, and the console. | not run |
| 10 | Font size at maximum and Remove animations on: nothing is cut off. | not run |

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

Netlify already runs the build (with schema validation) on every push. Add a CI job (GitHub Actions, set up by the owner, since the agent token can't touch workflows) that runs `npm test` (Vitest) and `npx playwright test --trace off` on pull requests. The Playwright config starts the local stack itself (`npm run dev:local`: build, mock services on 9999, local server on 8888), so the job needs no secrets and never reaches Claude or GitHub. Only Chromium is needed. The approve flow commits directly to `main`, so the Netlify build is the gate there: keep build-time validation strict.

## Sources

- W3C, WCAG 2.2: https://www.w3.org/TR/WCAG22/
- W3C, Understanding Target Size (Minimum): https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html
- web.dev, install criteria: https://web.dev/articles/install-criteria
- PWA installability troubleshooting and Lighthouse 12 PWA category removal: https://pwa.directory/blog/why-is-my-pwa-not-installable
- MDN, Using Service Workers: https://developer.mozilla.org/en-US/docs/Web/API/Service_Worker_API/Using_Service_Workers
- Playwright: https://playwright.dev/ ; axe-core for Playwright: https://github.com/dequelabs/axe-core-npm/tree/develop/packages/playwright
