# Changelog

All notable changes to The Solo Journal are recorded here. The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/). Dates use `YYYY-MM-DD`.

## [Unreleased]

First build of The Solo Journal. No version has been released yet.

### Added

- Public site: Home, Library (blogs, articles, trainings and resources), How it works, Resources and Guide.
- Library pages with search (Pagefind) and downloadable resource files.
- Installable web app: add to the Home Screen on iPhone, or install on Android.
- Offline reading for items the reader saves on the device, through a service worker.
- Agent Console at `/agents/`, for the site owner only:
  - Sign in with email and password, or with Google (Supabase Auth).
  - List the agents in `.claude/agents/`, and chat with any of them.
  - Review each proposed change as a diff, then Approve (commit to GitHub) or Send back.
  - Approve commits to `main`, and Netlify deploys the commit.
- Owner guide at `/guide/`, with the step-by-step setup, and detailed guides in `docs/guides/`.
- Project README with the repo layout, local development, tests and deploy steps.
- Decision records for the static front end with Netlify Functions (ADR 0001), Supabase Auth for the console (ADR 0002), the v1 build decisions (ADR 0003) and the Wave 3 console decisions (ADR 0004).
- Owner guides: a go-live checklist, Deploy Preview checks, and the optional `SUPABASE_CUSTOM_DOMAIN` and `CONSOLE_OWNER_IDS` variables.
- Owner guide notes on what to do when a reply shows **Keep going**, and when a proposal stays on **Publishing...**.
- Home card **Continue where you left off**: links to the training lesson you opened last on this device.
- Install sheet, **Install on your phone**: one place for the iPhone and Android steps. It opens from the Home band, the footer and the iPhone hint.
- Fraunces (display serif) and Inter (body text) are self-hosted, so no font request goes to another site.

### Changed

- Editorial magazine style (owner request, 2026-12-01). Serif headings, gradient bands, card grids with a black rule above each card, square corners, warm off-white pages and near-black text. This replaces the Apple Liquid Glass look.
- Resources are labelled **Download** on cards and item pages. File names and web addresses still use `resource`.
- The footer is black on every page. It has links to every section, the install buttons and a small print line.
- The tab bar is hidden from 768 px wide. At that width and up, the header shows all six links instead.
- The install hint remembers a dismissal for 14 days.
- Service worker cache `v3`. Fonts are cached on first use. The library filter links (`?type=`) work offline.
- Agents can propose changes only to library items: blogs, articles, trainings and resources in `content/`. They can no longer propose changes to the owner guides, the site code or the settings.
- The server checks the content of each proposal when it is saved, and refuses content that fails the check.
- A long chat reply stops at a safe point and shows a **Keep going** card. Select it to continue in the same chat. Background jobs are deferred.
- Owner guides: `SUPABASE_URL` is always the Supabase Project URL, even with a custom domain. A Supabase custom domain goes in `SUPABASE_CUSTOM_DOMAIN`, which adds that domain as a second accepted sign-in token issuer. Leave it out if you do not use a custom domain. The Supabase setup guide has one optional section for it, with the Google callback and Content Security Policy steps.
- The console accepts only `https://<project-ref>.supabase.co` as `SUPABASE_URL`. A wrong value shows "not configured".

### Removed

- The Liquid Glass look: the glass tab bar, toasts and sheets. The frosted tint stays on the sticky header only, with a solid fallback.

### Fixed

- Long headings wrap instead of overflowing on narrow screens.
- Owner guides: the approve steps and the proposal status now use the console's own labels (**Approve...**, **Approve and commit N files**, **Publishing...**).
- Accessibility, forced colors: controls and focus rings stay visible when the system forces colors.
- Accessibility, focus not obscured: a focused control is no longer covered by the sticky header or the tab bar at normal text size. See Known issues for 320 px with 200% text.
- Accessibility, 200% text: most layouts wrap instead of cutting text off. See Known issues for what remains.

### Security

- Console access needs the Supabase `super_admin` role in `app_metadata`. The role is checked on every request.
- Agents can only propose changes to paths on the write allow-list. Approve checks every path again on the server.
- Approve works on a stored proposal only. A proposal can be approved once. Approve and reject change a proposal's status only if it is still in the state they expect, so two clicks cannot both win.
- Only one chat reply can stream per signed-in owner at a time. The daily token budget is checked before every model turn.
- The test-only URL settings are ignored on production, and must never be set on Netlify.
- The GitHub token reaches one repository only and has no Workflows permission.
- Claude and GitHub keys live only in Netlify environment variables scoped to Functions.
- Content Security Policy and security headers on every static page. Functions send their own no-store and security headers.
- Deploy Preview guard (threat T20): a deploy that is not production and points at `main` gets 503 on every console call. A test approve cannot commit to the live branch. Set `GITHUB_BRANCH` per context (see Before go-live).

### Known issues

1. Slug collisions (R4, low): a new item's slug is checked only when the proposal is made, not again at approve.
2. The header scroll padding is about 18 px short at 320 px with 200% text.
3. The offline banner sits under the wrapped header on narrow screens.
4. Tab labels may break mid-word at 320 px with 200% text.
5. File sizes from 999,950 bytes up show as "1000 KB".
6. A manual screen-reader pass is still owed.
7. Real iOS Safari and Android devices are not yet tested. The end-to-end suite runs in Chromium with phone-sized viewports.

### Before go-live

Do these in order. Each step links to the guide that explains it.

1. Pin the Content Security Policy `connect-src` to your Supabase project, `https://<project-ref>.supabase.co`. Add your custom domain too, if you use one. See [Supabase setup, go-live step](docs/guides/supabase-setup.md#go-live-step-pin-the-sites-allowed-connections-to-your-project).
2. Set `GITHUB_BRANCH` per deploy context: Production `main`; Deploy Previews and Branch deploys `console-preview`. See [Deploy Preview checks, before you start](docs/guides/deploy-preview-checks.md#before-you-start).
3. Run Deploy Preview checks V1 to V4 on a Deploy Preview. See [Deploy Preview checks](docs/guides/deploy-preview-checks.md).
4. Check the Supabase settings: public sign-ups off, redirect URLs, session length, and the data API closed. See [Supabase setup](docs/guides/supabase-setup.md).
5. On the Deploy Preview, decode the `iss` of one real sign-in token in the browser. Never paste the token anywhere. Record the `iss` value in `docs/03`.
