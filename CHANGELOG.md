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

### Changed

- Agents can propose changes only to library items: blogs, articles, trainings and resources in `content/`. They can no longer propose changes to the owner guides, the site code or the settings.
- A long chat reply stops at a safe point and shows a **Keep going** card. Select it to continue in the same chat. Background jobs are deferred.
- Owner guides: `SUPABASE_URL` is always the Supabase Project URL, even with a custom domain. A Supabase custom domain goes in `SUPABASE_CUSTOM_DOMAIN`. The Supabase setup guide has one optional section for it, with the Google callback and Content Security Policy steps.
- The console accepts only `https://<project-ref>.supabase.co` as `SUPABASE_URL`. A wrong value shows "not configured".

### Fixed

- Owner guides: the approve steps and the proposal status now use the console's own labels (**Approve...**, **Approve and commit N files**, **Publishing...**).

### Security

- Console access needs the Supabase `super_admin` role in `app_metadata`. The role is checked on every request.
- Agents can only propose changes to paths on the write allow-list. Approve checks every path again on the server.
- Approve works on a stored proposal only. A proposal can be approved once. Approve and reject change a proposal's status only if it is still in the state they expect, so two clicks cannot both win.
- Only one chat reply can stream per signed-in owner at a time. The daily token budget is checked before every model turn.
- The test-only URL settings are ignored on production, and must never be set on Netlify.
- The GitHub token reaches one repository only and has no Workflows permission.
- Claude and GitHub keys live only in Netlify environment variables scoped to Functions.
- Content Security Policy and security headers on every static page. Functions send their own no-store and security headers.
