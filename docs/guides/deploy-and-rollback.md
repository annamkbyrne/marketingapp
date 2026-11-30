# Deploy, verify and roll back

Owner guide. Last updated: 2026-11-30. The screens were not re-checked against the live dashboards for this update.

This guide gets your own copy of The Solo Journal live on Netlify. It also covers the GitHub token, the Anthropic key, checks after a deploy, and how to go back to an earlier version.

Netlify, GitHub and Anthropic change their screens from time to time. If a name differs, look for the nearest match in the same menu. Netlify limits and prices can change. Check the page linked for the number before you rely on it.

For Supabase, follow [Supabase setup](supabase-setup.md) first. The site's sign-in needs it.

## How deploys work

- The site is connected to your GitHub repo. Every push to the `main` branch starts a build and a deploy.
- An approved change in the Agent Console is a commit to `main`. So an Approve also starts a deploy.
- If a build fails, Netlify keeps the last good deploy live. The site does not go down because of a failed build.
- Pull requests get a Deploy Preview: a test copy of the site at its own address. Check it before you merge.

## You need

- A GitHub account.
- A Netlify account.
- A Supabase project, set up with [Supabase setup](supabase-setup.md).
- An Anthropic Console account with billing turned on.
- A password manager.

## Part 1: Check the repo

1. Open [`annamkbyrne/marketingapp`](https://github.com/annamkbyrne/marketingapp) on GitHub.
2. Check that you can see it. You will connect this existing repo in Part 2. You do not need a fork.

## Part 2: Connect the repo to Netlify

1. Sign in to [Netlify](https://app.netlify.com/).
2. Select **Add new project**, then **Import an existing project**.
3. Select **GitHub**. Approve the Netlify app for your GitHub account. If asked, choose **Only select repositories** and pick `annamkbyrne/marketingapp`.
4. Select `annamkbyrne/marketingapp` in the list.
5. Check the build settings. They come from `netlify.toml` in the repo:

   | Setting | Value |
   |---|---|
   | Base directory | (leave empty) |
   | Build command | `npm run build` |
   | Publish directory | `dist` |
   | Functions directory | `netlify/functions` |

6. If Netlify asks for a Node version, use 22 or later. The project needs Node 22 or later. Netlify may read this from `package.json`. Check the build log in Part 6 if it fails.
7. Netlify may start a deploy now. Let it run. It can fail until Part 3 is done. That is expected.

## Part 3: Add the environment variables

Do this in Netlify: **Project configuration**, then **Environment variables**, then **Add a variable**.

For each variable:

1. Enter the name exactly as shown below.
2. Enter the value.
3. Under **Scopes**, select **Specific scopes**, then tick only **Functions**. Never tick **Builds**.
4. For secrets, tick **Contains secret values**.
5. Select **Create variable**.

| Name | Secret? | Value and where to get it |
|---|---|---|
| `ANTHROPIC_API_KEY` | Yes | The key from Part 5 |
| `GITHUB_TOKEN` | Yes | The token from Part 4 |
| `GITHUB_REPO` | No | `annamkbyrne/marketingapp` |
| `GITHUB_BRANCH` | No | `main` for Production. Optional, only for the Deploy Preview checks: choose **Different value for each deploy context** and set Deploy Previews and Branch deploys to `console-preview`. See [Deploy Preview checks](deploy-preview-checks.md). |
| `SUPABASE_URL` | No (public) | Supabase Project URL, `https://<project-ref>.supabase.co`. Always this, even if you use a Supabase custom domain. See [Supabase setup](supabase-setup.md), Part 2 and [Optional: custom domain](supabase-setup.md#optional-custom-domain-for-supabase). |
| `SUPABASE_ANON_KEY` | No (public by design) | Supabase anon (or publishable) key. Never the service role or secret key. |
| `DAILY_TOKEN_BUDGET` | No | Optional. The most Claude tokens the console may use in one UTC day. Leave it out to use `2000000`. |
| `SUPABASE_CUSTOM_DOMAIN` | No | Optional. Leave it out unless you use a Supabase custom domain. With a custom domain, set it to the `https://` address of that domain, with no path. `SUPABASE_URL` stays the Project URL. See [Supabase setup](supabase-setup.md#optional-custom-domain-for-supabase). |
| `CONSOLE_OWNER_IDS` | No | Optional. Comma-separated Supabase user IDs. If set, only these users can use the console, on top of the `super_admin` role. Find your ID in [Supabase setup](supabase-setup.md), under "Optional: your user ID for CONSOLE_OWNER_IDS". |

If you ever deploy a copy of this repo, set `GITHUB_REPO` to that copy so agent commits go to the right place.

**Never set these in Netlify.** They are for tests only: `ALLOW_TEST_OVERRIDES`, `ANTHROPIC_BASE_URL`, `GITHUB_API_URL`. If you find one, delete it.

**Delete these if they exist.** They came from an older version and no longer do anything: `ADMIN_PASSWORD_HASH`, `MEMBER_PASSWORD_HASH`, `SESSION_SECRET`, `INTERNAL_JOB_SECRET`.

Do not put any of these in `netlify.toml`, in the repo or in a message. Netlify only passes variables to the functions when they are set in this screen with the **Functions** scope.

## Part 4: Create the GitHub token

Use a fine-grained token that can reach only your repo. Do not use a classic token.

1. On GitHub, select your profile picture, then **Settings**.
2. Scroll to **Developer settings**, then **Personal access tokens**, then **Fine-grained tokens**.
3. Select **Generate new token**.
4. **Token name:** `solo-journal-netlify`.
5. **Resource owner:** `annamkbyrne`, the account that owns the repo.
6. **Expiration:** **90 days**. Put the renewal date in your calendar now.
7. **Repository access:** **Only select repositories**. Choose `annamkbyrne/marketingapp`.
8. **Permissions** > **Repository permissions**:
   - **Contents:** **Read and write**.
   - **Metadata:** **Read-only**. GitHub sets this one for you.
   - **Workflows:** leave **No access**.
   - Leave every other permission at **No access**.
9. Select **Generate token**.
10. Copy the token now. GitHub shows it once.
11. In Netlify, add `GITHUB_TOKEN` as in Part 3. Tick **Contains secret values**.

## Part 5: Create the Anthropic key

1. Sign in to the [Anthropic Console](https://console.anthropic.com/).
2. Open **API keys**, then select **Create key**. Name it `solo-journal-console`.
3. Copy the key now. It is shown once.
4. In Netlify, add `ANTHROPIC_API_KEY` as in Part 3. Tick **Contains secret values**.
5. In the Anthropic Console, open your workspace settings and set a **monthly spend limit**. Start with $50. You can raise it later.

Use a key for this site only. Do not reuse a key from another project.

## Go-live checklist

Do this before the live deploy in Part 6. Do the steps in order.

1. Check the variables in Part 3. Each one has the **Functions** scope only. Check that none of `ALLOW_TEST_OVERRIDES`, `ANTHROPIC_BASE_URL` or `GITHUB_API_URL` is set.
2. If you do not use a Supabase custom domain, check that `SUPABASE_CUSTOM_DOMAIN` is not set. If you do, check that `SUPABASE_URL` is the Project URL and `SUPABASE_CUSTOM_DOMAIN` is your custom domain. See [Supabase setup](supabase-setup.md#optional-custom-domain-for-supabase).
3. Ask Claude Code to pin the Content Security Policy to your Supabase project. It should change `connect-src` in `netlify.toml` from `https://*.supabase.co` to your exact project address, `https://<project-ref>.supabase.co`. If you use a custom domain, ask for that address to be added too. Both must be in the list. The change goes in a pull request, so it gets a Deploy Preview.
4. Do not edit `netlify.toml` in the Agent Console. Changes to it need a reviewed commit and security sign-off.
5. Run the [Deploy Preview checks](deploy-preview-checks.md) on that pull request's Deploy Preview. Do not merge if a check fails.
6. Merge the pull request only after every check passes. The merge starts the live deploy.

## Part 6: Deploy

Start this part only when the go-live checklist is done.

1. In Netlify, open **Deploys**.
2. Select **Trigger deploy**, then **Deploy site**.
3. Wait for the status to show **Published**. The first build can take a few minutes.
4. If the status shows **Failed**:
   1. Select the failed deploy.
   2. Open the build log.
   3. Find the first error line in red. It names the step that failed.
   4. Fix that step (usually a variable or a setting from Parts 2 to 5).
   5. Select **Trigger deploy** again.

The previous live site stays up while you fix a failed build.

## Part 7: Check the site after a deploy

Do this after the first deploy and after any change you approved.

1. Open your site's address in a private browser window.
2. **Home:** check that the page loads and the menu works.
3. **Library:** open the Library, then one item. Check that the text shows.
4. **Download:** download one file. Check that it saves.
5. **Install:** on your phone, check the Home Screen install steps (step 8 of the owner guide, at `/guide/` on your site).
6. **Sign-in:** open `/agents/` and sign in. Check that the agent list appears.
7. **Chat:** send "hello" to one agent. Check that it replies.

If a check fails, go to Part 9 (roll back) first, then find the cause.

## Part 8: Approve a change and check the deploy

1. In `/agents/`, open a proposal and read the diff.
2. Select **Approve...**. Read the message that opens. Then select **Approve and commit 1 file** (or the number of files shown).
3. Wait for the message **Committed 1 file. Deploying now.** (or **Committed** and the number of files, for more than one). If the proposal stays on **Publishing...**, see Troubleshooting below.
4. In Netlify, open **Deploys**. A new deploy starts. Wait for **Published**. This takes about a minute.
5. Run the checks in Part 7 for the changed page.

If you do not like the change, do not approve it. Select **Send back** instead.

## Part 9: Roll back

Use this when a deploy breaks the site. It takes about a minute.

1. In Netlify, open **Deploys**.
2. Find the last deploy that worked. Use its date and commit message. It is the deploy from before the problem started.
3. Select that deploy.
4. Select **Publish deploy**.
5. Check the site with the checks in Part 7.
6. Fix the problem with a new commit or a new proposal. The next Approve or push then deploys the fixed version. Do not leave the old version as the only copy.

### If auto publishing is off

Netlify can stop publishing new deploys automatically. If new changes do not go live, check this:

1. In Netlify, open the site's **Project configuration**.
2. Open **Build & deploy**, then **Continuous deployment**.
3. Find the **Publishing** or **Auto publishing** setting, and turn it on.

## Rotate secrets

| Secret | When | How |
|---|---|---|
| GitHub token | Every 90 days, or at once if it may have leaked | Part 4. Create a new token, paste it into `GITHUB_TOKEN`, redeploy. Then delete the old token on GitHub. |
| Anthropic key | At once if it may have leaked | Part 5. Create a new key, update `ANTHROPIC_API_KEY`, redeploy. Then delete the old key in the Anthropic Console. |
| Supabase owner password | When you think it may have leaked | See [Supabase setup](supabase-setup.md), Troubleshooting. |

After you change a variable, deploy again. Netlify only gives new values to the functions on a new deploy.

## Build hooks (only if auto deploys stop)

A build hook is a secret URL that starts a deploy when someone opens it. Use one only if continuous deployment is off and you still need a way to deploy. Anyone with the URL can start a build, so keep it secret. Do not put it in the repo.

1. In Netlify, open **Project configuration**, then **Build & deploy**, then **Build hooks**.
2. Select **Add build hook**, name it, and choose the `main` branch.
3. Copy the URL and store it in your password manager.

## Troubleshooting

| What you see | What to check |
|---|---|
| The build says a command failed | Open the log. Check the build command is `npm run build` and the publish directory is `dist`. |
| The console says "not configured" | A variable is missing or has the wrong scope. Check Part 3. The console accepts only `https://<project-ref>.supabase.co` as `SUPABASE_URL`, so a wrong `SUPABASE_URL` causes this error. See [Supabase setup](supabase-setup.md#optional-custom-domain-for-supabase). Deploy again. |
| Every console call fails after you set a Supabase custom domain | Check that `SUPABASE_URL` is the Project URL, not the custom domain. Check the function logs for `bad_token_iss`. Deploy again. See [Supabase setup](supabase-setup.md#optional-custom-domain-for-supabase). |
| The chat says the key was rejected | Check `ANTHROPIC_API_KEY`. Check the key is not deleted and the spend limit is not reached. |
| The chat says the budget is used up | Wait until the next UTC day. Or raise `DAILY_TOKEN_BUDGET`, then deploy. |
| Approve says the site changed | Someone changed `main` after the proposal. Ask the agent to propose the change again. |
| Approve says the GitHub token is not allowed | Check the token's repo access and its **Contents: Read and write** permission. Check it has not expired. |
| The site shows an old version | Check the **Deploys** page. Make sure the latest deploy is **Published**. Then hard-refresh the page. |
| The reply stops and a **Keep going** card appears | Select **Keep going**. The reply continues in the same chat. Each continuation uses part of the daily token budget. |
| A proposal stays on **Publishing...** | Reload the page. Open the repo on GitHub, then its recent commits on `main`. A commit whose message ends with `(approved in Agent Console)` means the change went through. Check **Deploys** in Netlify. If there is no such commit, ask the agent to propose the change again. |

## Related guides

- [Deploy Preview checks](deploy-preview-checks.md)
- [Supabase setup](supabase-setup.md)
- [Local development](local-development.md)
- [The owner guide](../../src/guide/guide.md), also at `/guide/`
