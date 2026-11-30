# Deploy Preview checks for the Agent Console

Run these checks **on a Netlify Deploy Preview, not on your computer.** The local server does not emulate Netlify's deploy context, its rate limits, or real Supabase sign-in. A pass on your laptop proves nothing about these.

Do them once before go-live, and again after any change to sign-in, headers or the approve flow. If a check fails, do not merge. Tell the agent team what you saw.

## Before you start

1. In Netlify, open the project and go to **Deploys**.
2. Open the Deploy Preview for your pull request. Note its address: `https://deploy-preview-<number>--<site>.netlify.app`.
3. Open **Logs and metrics**, then **Functions**, in a second browser tab. You will read function logs there.
4. Do **not** add the Deploy Preview address to the Supabase redirect URLs. The live project lists only your production `/agents/` address (see [Supabase setup](supabase-setup.md), Part 8). Google sign-in is not checked on the preview; see "After go-live" below.
5. **Set up a throwaway branch first. Do not skip this.** Checks V3 and V4 make a real commit. The site setting `GITHUB_BRANCH` is `main`, and it applies to every deploy, including Deploy Previews. Without this step, the test commit lands on `main` and redeploys your live site. Settings in `netlify.toml` do not reach the console functions, so this must be done in Netlify:
   1. On GitHub, create a branch named `console-preview` from `main` (the **Branch** menu on the repo's Code page, type the name, then **Create branch**). Do not delete it afterwards. Re-use it for every run.
   2. In Netlify, open **Project configuration**, then **Environment variables**, and select `GITHUB_BRANCH`.
   3. Select **Options**, then **Edit**. Choose **Different value for each deploy context**.
   4. Set **Production** to `main`.
   5. Set **Deploy Previews** to `console-preview`. Set **Branch deploys** to `console-preview` too. Leave **Local development (Netlify CLI)** as it is.
   6. Keep **Scopes** on **Functions** only. Select **Save**.
   7. Trigger a fresh Deploy Preview (push a new commit to the pull request, or use **Deploys**, then **Trigger deploy**). Variable changes only apply to deploys built after the change.
   8. Confirm before you continue. Open the variable again and check that the **Deploy Previews** row shows `console-preview` and the **Production** row shows `main`. Then check that the preview you will test was built after you saved (its deploy time is later than the change). If anything is unclear, do **not** run V3 or V4. Tell the agent team.
   9. After V3 and V4, the test commits sit on `console-preview`, not on the live site. Never merge `console-preview` into `main`.

## V1: password sign-in works

On a Deploy Preview, check **password** sign-in only. Password sign-in needs no redirect address.

1. Open `<preview address>/agents/` in a private window.
2. Sign in with your **password**.
3. Expected: the agent list loads. In Functions logs, `agents` shows status 200.
4. In the function logs for the sign-in, search for `bad_token` and `bad_token_iss`.
5. Expected: neither appears. If either appears, stop and report it.

## V2: the deploy context is detected

1. In the function logs, find the line that records the deploy context (it shows `CONTEXT` or `context.deploy.context`).
2. On the Deploy Preview, expected value: `deploy-preview`.
3. Repeat on the production site after the merge. Expected value: `production`.
4. If the value is empty or wrong, report it. Some safety checks depend on it.

## V3: approve is not refused for its origin

Only run this after step 5 of "Before you start" is done and confirmed. The commit goes to `console-preview`.

1. In the console on the preview, ask an agent for a small change, such as a typo fix in a library file.
2. Click **Approve** on the proposal.
3. Expected: the approve request is accepted.
4. In the function logs, search for `bad_origin`. Expected: it does not appear.

## V4: approving twice gives one commit

1. Take the proposal from V3, or make a new one.
2. Click **Approve**. Wait for it to finish.
3. Click **Approve** on the same proposal again (reopen the page if the button is gone).
4. Expected: GitHub shows **one** commit for it on the `console-preview` branch (and none on `main`), and the second attempt is refused with status **409**.
5. In the function logs for `proposal-approve`, expected: one success and one 409.

## Also check

### Content Security Policy

1. Open the preview in Chrome. Open DevTools (F12), then the **Console** tab.
2. Sign in with password. Open Home, Library (try a search) and Agents.
3. Expected: no message that starts with `Refused to ...` or mentions `Content Security Policy`.
4. If the site sends a Report-Only policy, no violation reports should be listed for sign-in either.

### The GitHub token cannot write workflows

1. Ask the agent team (in Claude Code, not the console) to run a test write of `.github/workflows/x.yml` using the console's GitHub token against a throwaway branch.
2. Expected: GitHub refuses it (403 or 404), and no file appears.
3. Delete the throwaway branch afterwards.

## After go-live: Google sign-in on production

Google sign-in cannot be checked on a Deploy Preview, because the live project only accepts your production address. Check it on production, right after go-live.

1. Open `https://<your production site>/agents/` in a private window.
2. Sign in with **Google**.
3. Expected: you return to `/agents/` and the agent list loads, with status 200.
4. In the function logs, search for `bad_token` and `bad_token_iss`. Expected: neither appears.
5. If Google sign-in fails, roll back: publish the previous deploy, as described in [Deploy and roll back](deploy-and-rollback.md) (Part 9). Then tell the agent team what you saw. Password sign-in still works as a way in.

## Record the result

Write down the date, the preview address, and pass or fail for V1, V2, V3, V4 and the two extra checks. After go-live, add the result of the Google sign-in check on production. Send the notes to the agent team. Do not paste tokens, cookies or full log lines that contain them.
