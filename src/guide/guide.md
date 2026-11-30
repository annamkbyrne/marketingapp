# Guide

Set up and deploy your own Solo Journal, step by step.

This guide is for the site owner. Each step has one action. Do them in order. Full detail for steps 4, 5 and 7 is in the [Supabase setup guide](https://github.com/annamkbyrne/marketingapp/blob/main/docs/guides/supabase-setup.md) and the [deploy and rollback guide](https://github.com/annamkbyrne/marketingapp/blob/main/docs/guides/deploy-and-rollback.md), both in the repo on GitHub.

## Before you start

You need these accounts and things:

1. A GitHub account.
2. A Netlify account.
3. A Supabase account.
4. A Claude API account with billing turned on, from the Anthropic Console.
5. A password manager, to keep the passwords and keys.
6. Your phone, for the install step.

Screens change over time. If a button name differs, look for the closest match in the same menu.

## 1. Copy the code from GitHub

1. Open the [Solo Journal repo on GitHub](https://github.com/annamkbyrne/marketingapp).
2. Check that you can see the repo. Its name is `annamkbyrne/marketingapp`. You will connect this repo in step 2.

## 2. Create the site on Netlify

1. Sign in to [Netlify](https://app.netlify.com/).
2. Select **Add new project**, then **Import an existing project**.
3. Choose **GitHub**, then select `annamkbyrne/marketingapp`.
4. Check the build settings: build command `npm run build`, publish directory `dist`.
5. If Netlify starts a deploy now, let it run. It may fail until the variables are in place. That is expected. Steps 3 to 7 fix it.

## 3. Add your environment variables

1. In Netlify, open **Project configuration**, then **Environment variables**.
2. Add `GITHUB_REPO` with the value `annamkbyrne/marketingapp`. If you ever deploy a copy of this repo, set `GITHUB_REPO` to that copy so agent commits go to the right place.
3. Add `GITHUB_BRANCH` with the value `main`.
4. Set the scope of each variable to **Functions** only. Never choose **Builds**.
5. Add the rest as you get them in steps 4, 5 and 6: `SUPABASE_URL`, `SUPABASE_ANON_KEY`, `GITHUB_TOKEN` and `ANTHROPIC_API_KEY`.
6. Mark `GITHUB_TOKEN` and `ANTHROPIC_API_KEY` as secret values.
7. Delete any of these if they exist: `ADMIN_PASSWORD_HASH`, `MEMBER_PASSWORD_HASH`, `SESSION_SECRET`, `INTERNAL_JOB_SECRET`.
8. Never add `ALLOW_TEST_OVERRIDES`, `ANTHROPIC_BASE_URL` or `GITHUB_API_URL`. They are for tests only. If you find one, delete it.

## 4. Create your Supabase project and make yourself super admin

1. Sign in to [Supabase](https://supabase.com/dashboard) and select **New project**.
2. Name the project, choose a region near you, and save the database password in your password manager.
3. Wait until the project is ready.
4. Open **Project Settings**, then **API**. Copy the **Project URL** into the `SUPABASE_URL` variable in Netlify.
5. Copy the **anon** key (or the publishable key) into `SUPABASE_ANON_KEY`. Do not copy the service role or secret key.
6. Open **Authentication**, then **Users**. Select **Add user**, enter your email and a strong password, and create the user.
7. Open the **SQL Editor**. Paste the query from the Supabase guide, replace `your@email.com` with your email, and select **Run**.
8. Check that the result shows your email with the role `super_admin`.
9. Open **Authentication**, then **Sign In / Providers**. Turn off **Allow new users to sign up**.
10. Open **Authentication**, then **URL Configuration**. Set **Site URL** to your Netlify site address.
11. Add `https://your-site.netlify.app/agents/` under **Redirect URLs**, using your own site address.
12. Optional. Only if you use a Supabase custom domain, follow the custom domain section of the [Supabase setup guide](https://github.com/annamkbyrne/marketingapp/blob/main/docs/guides/supabase-setup.md#optional-custom-domain-for-supabase). Keep `SUPABASE_URL` as the Project URL, and put your custom domain in `SUPABASE_CUSTOM_DOMAIN`. Otherwise, leave `SUPABASE_CUSTOM_DOMAIN` out.
13. Optional. To limit the console to your own user, add `CONSOLE_OWNER_IDS` in Netlify, with your Supabase user ID. Leave it out otherwise.

The full steps, including Google sign-in and the user ID, are in the [Supabase setup guide](https://github.com/annamkbyrne/marketingapp/blob/main/docs/guides/supabase-setup.md).

## 5. Create a GitHub token

1. On GitHub, open **Settings**, then **Developer settings**, then **Personal access tokens**, then **Fine-grained tokens**.
2. Select **Generate new token**.
3. Set **Expiration** to 90 days.
4. Under **Repository access**, select **Only select repositories**, then choose `annamkbyrne/marketingapp`.
5. Under **Permissions**, set **Contents** to **Read and write**. Leave everything else off.
6. Select **Generate token**, then copy the token.
7. In Netlify, add `GITHUB_TOKEN` with the token as its value. Mark it as a secret.

## 6. Add your Anthropic API key

1. Sign in to the [Anthropic Console](https://console.anthropic.com/).
2. Open **API keys**, then select **Create key**.
3. Copy the key once.
4. In Netlify, add `ANTHROPIC_API_KEY` with the key as its value. Mark it as a secret.
5. In the Anthropic Console, set a monthly spend limit. Start with $50.

## 7. Deploy

Before you deploy the live site, finish the go-live checklist in the [deploy and rollback guide](https://github.com/annamkbyrne/marketingapp/blob/main/docs/guides/deploy-and-rollback.md#go-live-checklist). Then run the [Deploy Preview checks](https://github.com/annamkbyrne/marketingapp/blob/main/docs/guides/deploy-preview-checks.md). Do not go live if a check fails.

1. In Netlify, open **Deploys**.
2. Select **Trigger deploy**, then **Deploy site**.
3. Wait for the status **Published**. It takes a few minutes the first time.
4. If the status says **Failed**, open the log and look for the first red line. Fix the variable or setting it names, then deploy again. The old site stays live until a new deploy works.

## 8. Install on your phone

1. Open your site's address in your phone's browser.
2. On iPhone, open the site in Safari. Tap the **Share** button, the square with an arrow pointing up. Scroll down and tap **Add to Home Screen**. Tap **Add**.
3. On Android, open the browser menu and choose **Install app** or **Add to Home Screen**.
4. Check that The Solo Journal opens from your Home Screen.

## 9. Try the Agents area

1. Open `https://your-site.netlify.app/agents/` in a browser.
2. Sign in with your owner email and password, or with Google if you set it up.
3. Check that the list of agents appears.
4. Select an agent and send it the message "hello". You should get a reply.
5. When an agent proposes a change, read the diff. Select **Approve...** only if you want the change, then **Approve and commit 1 file** (or the number of files shown). Approve commits it to GitHub, and the site updates in about a minute.
6. If a reply stops and a **Keep going** card appears, select **Keep going**. The reply continues in the same chat.
7. If a proposal stays on **Publishing...** for a long time, reload the page. Then open the repo on GitHub and look through the recent commits on `main`. A commit that ends with `(approved in Agent Console)` means the change went through. If you find no such commit, go back to the agent and ask it to propose the change again.

Agents can change only library items: blogs, articles, trainings and resources. They cannot change the site's code, its settings or these guides.

## 10. Roll back a change

1. In Netlify, open **Deploys**.
2. Find the last deploy that worked and open it.
3. Select **Publish deploy**.
4. Check the site. Then fix the problem with a new change, so the history stays clear.

For the full rollback steps, see the [deploy and rollback guide](https://github.com/annamkbyrne/marketingapp/blob/main/docs/guides/deploy-and-rollback.md).

## Next steps

- Read the [Resources page](/resources/) to see every link the project uses.
- Read [How it works](/how-it-works/) to learn how the agents and approvals fit together.
