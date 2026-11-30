# Deploy Preview checks for the Agent Console

Run these checks **on a Netlify Deploy Preview, not on your computer.** The local server does not emulate Netlify's deploy context, its rate limits, or real Supabase sign-in. A pass on your laptop proves nothing about these.

Do them once before go-live, and again after any change to sign-in, headers or the approve flow. If a check fails, do not merge. Tell the agent team what you saw.

## Before you start

1. In Netlify, open the project and go to **Deploys**.
2. Open the Deploy Preview for your pull request. Note its address: `https://deploy-preview-<number>--<site>.netlify.app`.
3. Open **Logs and metrics**, then **Functions**, in a second browser tab. You will read function logs there.
4. Make sure the Supabase redirect URLs include the Deploy Preview address (see [Supabase setup](supabase-setup.md)). If not, Google sign-in fails for a reason that has nothing to do with the code.
5. Use a test commit target you can throw away. Check 4 makes a real commit on the preview's branch.

## V1: sign-in works with both methods

1. Open `<preview address>/agents/` in a private window.
2. Sign in with your **password**.
3. Expected: the agent list loads. In Functions logs, `agents` shows status 200.
4. Sign out. Sign in with **Google**.
5. Expected: the same agent list loads, with status 200.
6. In the function logs for both sign-ins, search for `bad_token` and `bad_token_iss`.
7. Expected: neither appears. If either appears, stop and report it.

## V2: the deploy context is detected

1. In the function logs, find the line that records the deploy context (it shows `CONTEXT` or `context.deploy.context`).
2. On the Deploy Preview, expected value: `deploy-preview`.
3. Repeat on the production site after the merge. Expected value: `production`.
4. If the value is empty or wrong, report it. Some safety checks depend on it.

## V3: approve is not refused for its origin

1. In the console on the preview, ask an agent for a small change, such as a typo fix in a library file.
2. Click **Approve** on the proposal.
3. Expected: the approve request is accepted.
4. In the function logs, search for `bad_origin`. Expected: it does not appear.

## V4: approving twice gives one commit

1. Take the proposal from V3, or make a new one.
2. Click **Approve**. Wait for it to finish.
3. Click **Approve** on the same proposal again (reopen the page if the button is gone).
4. Expected: GitHub shows **one** commit for it, and the second attempt is refused with status **409**.
5. In the function logs for `proposal-approve`, expected: one success and one 409.

## Also check

### Content Security Policy

1. Open the preview in Chrome. Open DevTools (F12), then the **Console** tab.
2. Sign in with password, then again with Google. Open Home, Library (try a search) and Agents.
3. Expected: no message that starts with `Refused to ...` or mentions `Content Security Policy`.
4. If the site sends a Report-Only policy, no violation reports should be listed for sign-in either.

### The GitHub token cannot write workflows

1. Ask the agent team (in Claude Code, not the console) to run a test write of `.github/workflows/x.yml` using the console's GitHub token against a throwaway branch.
2. Expected: GitHub refuses it (403 or 404), and no file appears.
3. Delete the throwaway branch afterwards.

## Record the result

Write down the date, the preview address, and pass or fail for V1, V2, V3, V4 and the two extra checks. Send the notes to the agent team. Do not paste tokens, cookies or full log lines that contain them.
