# The Solo Journal

The Solo Journal is a mobile-first, installable web app (a PWA). A solo business owner's clients use it to read blogs and articles, work through trainings and download resources. Saved items open without signal.

The owner also has an **Agent Console** at `/agents/`. It lets the owner chat with the AI agents in `.claude/agents/` and approve the changes they propose. An approved change is committed to GitHub, and the commit makes Netlify redeploy the site.

The design rule: **static front end, Netlify Functions for the Claude and GitHub calls, no other servers.**

## Features

- **Library:** blogs, articles, trainings and downloadable resources, written as Markdown in `content/`. Search with Pagefind.
- **Install:** add to the Home Screen on iPhone (Share, then Add to Home Screen) or install the app on Android.
- **Offline:** saved items open without internet. A service worker caches them.
- **Agent Console** (owner only, `/agents/`): list the agents, chat with one, review each proposal as a diff, then **Approve...** (commit to GitHub) or **Send back**.
- **Public pages:** Home, Library, How it works, Resources and Guide.

## Tech

| Part | What it is |
|---|---|
| Site | [Astro](https://astro.build/) static output in `dist/`, [Pagefind](https://pagefind.app/) search index |
| Hosting | [Netlify](https://www.netlify.com/): static files, Functions, Blobs (proposals, daily usage counts and chat locks) |
| Agent calls | [Claude API](https://docs.claude.com/) (Console only), [GitHub REST API](https://docs.github.com/en/rest) (read files, commit on Approve) |
| Console sign-in | [Supabase Auth](https://supabase.com/docs/guides/auth) only (email and password, or Google). No Supabase database. |
| Tests | [Vitest](https://vitest.dev/) (unit), [Playwright](https://playwright.dev/) (end to end) |

Decisions are in [`docs/`](docs/README.md). The Supabase exception is in [ADR 0002](docs/adr/0002-supabase-auth-for-console.md).

## Repository layout

| Path | What is in it |
|---|---|
| `content/` | Library items as Markdown with front matter (blog, articles, trainings, resources) |
| `src/` | Pages, components, styles and client scripts |
| `src/guide/guide.md` | The owner guide, shown at `/guide/` |
| `public/` | Files copied as they are: manifest, service worker, icons, downloadable files |
| `netlify/functions/` | Server code for the Claude and GitHub calls. `_lib/allowlist.ts` lists the only paths agents may change: library Markdown in `content/`. |
| `.claude/agents/`, `.claude/skills/` | The agent team and its shared skills |
| `knowledge/<agent>/` | Each agent's reference notes (`docs/`) and worked examples (`examples/`) |
| `docs/` | Design docs, decision records (`adr/`), owner guides (`guides/`) |
| `netlify.toml` | Build, Functions and security header settings |
| `tests/` | Unit, function and end-to-end tests |

## Local development

1. Install Node 22 or later.
2. Run `npm install`.
3. Copy `.env.example` to `.env` and fill in test values. Never commit `.env`.
4. Run `npm run dev` to preview the site, or `npm run dev:local` to run the functions with local mocks for Claude, GitHub and Supabase.

Mock logins and the full local setup are in [`docs/guides/local-development.md`](docs/guides/local-development.md).

## Tests

| Command | What it runs |
|---|---|
| `npm run build` | Builds the site and the search index into `dist/` |
| `npm test` | Unit and function tests (Vitest). Calls mocks only, never the real Claude API or GitHub. |
| `npm run test:e2e` | End-to-end tests in Chromium (Playwright) |
| `npm run check` | Type and Astro checks |

If Chromium is missing for end-to-end tests, run `npx playwright install chromium`.

## Deploy to Netlify

The full walkthrough, with screens and rollback, is in [`docs/guides/deploy-and-rollback.md`](docs/guides/deploy-and-rollback.md). Before go-live, also work through the [Before go-live checklist](CHANGELOG.md#before-go-live). The short version:

1. **Connect your existing repo** `annamkbyrne/marketingapp` in Netlify. Select **Add new project** → **Import an existing project** → **GitHub**, then choose `annamkbyrne/marketingapp`.
2. **Check the build settings.** They come from `netlify.toml`:

   | Setting | Value |
   |---|---|
   | Build command | `npm run build` |
   | Publish directory | `dist` |
   | Functions directory | `netlify/functions` |

3. **Add the environment variables** (table below). Set the scope to **Functions** only, and mark the secrets as secret.
4. **Create the Supabase project** and make yourself super admin. Steps: [`docs/guides/supabase-setup.md`](docs/guides/supabase-setup.md).
5. **Create the GitHub token** (below). Put it in `GITHUB_TOKEN`.
6. **Finish the go-live checklist** in [`docs/guides/deploy-and-rollback.md`](docs/guides/deploy-and-rollback.md#go-live-checklist). It pins the Content Security Policy to your Supabase project and sets any optional variables you need.
7. **Check a Deploy Preview.** Run the checks in [`docs/guides/deploy-preview-checks.md`](docs/guides/deploy-preview-checks.md) on a Deploy Preview, not on your computer. Do not go live if a check fails.
8. **Deploy.** Select **Deploys** → **Trigger deploy** → **Deploy site**. Wait for the status **Published**.
9. **Verify the console.** Open `https://<your-site>/agents/`, sign in, and check that the agent list appears.

### Environment variables

Set these in **Netlify → Project configuration → Environment variables**. Use the scope **Functions** only, never **Builds**.

| Name | Secret? | Where to get the value |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes | Anthropic Console → API keys |
| `GITHUB_TOKEN` | Yes | GitHub → Settings → Developer settings → Fine-grained tokens (see below) |
| `GITHUB_REPO` | No | `annamkbyrne/marketingapp` |
| `GITHUB_BRANCH` | No | `main` |
| `SUPABASE_URL` | No (public) | Supabase → Project Settings → API → Project URL, `https://<project-ref>.supabase.co`. Always this, even if you use a custom domain. |
| `SUPABASE_ANON_KEY` | No (public by design) | Supabase → Project Settings → API keys: the **anon** (or publishable) key. Never the service role or secret key. |
| `DAILY_TOKEN_BUDGET` | No | Optional. Claude tokens allowed per day (UTC). Default `2000000`. |
| `SUPABASE_CUSTOM_DOMAIN` | No | Optional. Leave it out unless you use a Supabase custom domain. Set it to the domain's `https://` address. `SUPABASE_URL` stays the Project URL. See [Optional: custom domain](docs/guides/supabase-setup.md#optional-custom-domain-for-supabase). |
| `CONSOLE_OWNER_IDS` | No | Optional. Comma-separated Supabase user IDs. If set, only these users can use the console, on top of the `super_admin` role. |

If you ever deploy a copy of this repo, set `GITHUB_REPO` to that copy so agent commits go to the right place.

**Do not set** these in Netlify: `ALLOW_TEST_OVERRIDES`, `ANTHROPIC_BASE_URL`, `GITHUB_API_URL`. They are for tests only.

**Delete** these if they exist from an older version: `ADMIN_PASSWORD_HASH`, `MEMBER_PASSWORD_HASH`, `SESSION_SECRET`, `INTERNAL_JOB_SECRET`.

### GitHub token

Create a fine-grained token that can reach this one repository only:

1. On GitHub, open **Settings** → **Developer settings** → **Personal access tokens** → **Fine-grained tokens** → **Generate new token**.
2. **Resource owner:** the account that owns your repo.
3. **Expiration:** 90 days. Put the renewal date in your calendar.
4. **Repository access:** **Only select repositories**, then your repo.
5. **Permissions:** **Contents**, set to **Read and write**. Leave **Workflows** off.
6. Generate the token, copy it once, and paste it into `GITHUB_TOKEN` in Netlify.

### Verify the console

1. Open `https://<your-site>/agents/`.
2. Sign in with the owner account.
3. Check that the agent list loads.
4. Send "hello" to one agent. A reply means the Claude key works.
5. Review a proposal, then Approve only if the diff is what you want. Approve commits to `main` and starts a deploy.

### Roll back

If a change breaks the site, publish an earlier deploy:

1. In Netlify, open **Deploys**.
2. Select the last good deploy.
3. Select **Publish deploy**.

Then fix the problem with a new commit. Details are in [`docs/guides/deploy-and-rollback.md`](docs/guides/deploy-and-rollback.md).

## Security notes

- Secrets live only in Netlify environment variables scoped to Functions. They never go in `netlify.toml`, in the build, in the client code, in a commit or in a log.
- Agents only **propose** changes. Nothing is committed without the owner's Approve click. Approve checks every path against the allow-list again.
- In v1 the allow-list covers library content only: `content/blog`, `content/articles`, `content/trainings` and `content/resources`. Agents cannot propose changes to site code, settings, the owner guides or the design docs.
- The GitHub token reaches one repository only and has no Workflows permission.
- `/agents/` accepts only users whose Supabase `app_metadata.role` is `super_admin`. Turn off public sign-ups in Supabase.
- The Content Security Policy in `netlify.toml` limits where the browser can connect. Changes to it need a reviewed commit and security sign-off.
- Threat model: [`docs/security/console-threat-model.md`](docs/security/console-threat-model.md).

## Documentation

| Doc | For |
|---|---|
| [Owner guide](src/guide/guide.md) (also at `/guide/`) | Step-by-step setup in one place |
| [Supabase setup](docs/guides/supabase-setup.md) | Creating the project, sign-in, super admin |
| [Deploy and rollback](docs/guides/deploy-and-rollback.md) | Netlify, environment variables, GitHub token, go-live checklist, verify, roll back |
| [Deploy Preview checks](docs/guides/deploy-preview-checks.md) | Checks to run on a Deploy Preview before go-live |
| [Local development](docs/guides/local-development.md) | Running and testing on your computer |
| [Design docs index](docs/README.md) | Architecture, PWA, console, testing, accessibility |
| [Decision records](docs/adr/) | Why things are the way they are |
| [Changelog](CHANGELOG.md) | What changed, by release |
