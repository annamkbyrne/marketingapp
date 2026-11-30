# Supabase setup for the Agent Console

Owner guide. Last updated: 2026-11-30. The dashboard screens were not re-checked live for this update.

Supabase does one job here: it checks who is signing in to the Agent Console at `/agents/`. It stores no site data. Do not create tables. You will not need a database password after setup.

Why: [ADR 0002](../adr/0002-supabase-auth-for-console.md). Security rules: [console threat model, section 4](../security/console-threat-model.md).

> **Check first.** The steps below were written from the design docs. The Supabase dashboard was not checked live when this was written. Menu names may differ. If a name differs, look for the nearest match in the same menu. If a step does not match, stop and ask the agent team to update this guide (see the end of this file).

## You need

- A Supabase account.
- Your site's address, for example `https://your-site.netlify.app`.
- Your owner email address.
- A password manager.
- Netlify access, to paste two values into environment variables.
- Optional: a Google account, for "Continue with Google".

## Part 1: Create the project

1. Go to [supabase.com/dashboard](https://supabase.com/dashboard) and sign in.
2. Select **New project**.
3. Choose an organization. Enter a project name, for example `solo-journal`.
4. Generate a database password and save it in your password manager. The console does not use it, but the project needs it.
5. Choose the region closest to you.
6. Select **Create new project**.
7. Wait until the dashboard shows the project is ready. This can take a few minutes.

## Part 2: Copy the two public values into Netlify

1. In the project, open **Project Settings**, then **API** (on newer dashboards, **API Keys** or **Connect**).
2. Copy the **Project URL**. It looks like `https://abcdefghijklmnopqrst.supabase.co`.
3. In Netlify, open **Project configuration**, then **Environment variables**.
4. Add `SUPABASE_URL`. Paste the Project URL, `https://<project-ref>.supabase.co`. Use this even if you use a custom domain. Set the scope to **Functions** only. Do not mark it secret. See [Optional: custom domain](#optional-custom-domain-for-supabase).
5. Go back to Supabase. Copy the **anon** key, or the **publishable** key if you see that name.
6. In Netlify, add `SUPABASE_ANON_KEY`. Paste the key. Set the scope to **Functions** only. Do not mark it secret. It is public by design.
7. Do **not** copy the **service_role** key or any **secret** key. The site never needs them. If you see one in Netlify, delete it.

## Part 3: Create your owner account

1. In Supabase, open **Authentication**, then **Users**.
2. Select **Add user**, then **Create new user**.
3. Enter your owner email address.
4. Enter a strong password. Save it in your password manager.
5. Tick **Auto Confirm User** if you see it. This skips the email check. If you do not see it, confirm the email from the message Supabase sends.
6. Select **Create user**.

## Part 4: Make yourself super admin

The console accepts only users whose `app_metadata.role` is `super_admin`. You set this with SQL, once.

1. In Supabase, open **SQL Editor**, then **New query**.
2. Paste this query. Replace `your@email.com` with your owner email address. Keep the quotes.

   ```sql
   update auth.users
   set raw_app_meta_data = coalesce(raw_app_meta_data, '{}'::jsonb) || '{"role":"super_admin"}'::jsonb
   where email = 'your@email.com';
   ```

3. Select **Run**. You should see a message that one row was updated.
4. Paste and run this check query:

   ```sql
   select id, email, raw_app_meta_data->>'role' as role from auth.users;
   ```

5. Check the result. Your email should show the role `super_admin`. Other users should show no role.
6. Sign out of the console, then sign in again. This gives you a new sign-in token that carries the role.

> **Do not** put the role in `user_metadata`, or set it in any file in this repo. Anyone who can edit their own profile can change `user_metadata`, so it does not count as a role.

## Optional: your user ID for CONSOLE_OWNER_IDS

Skip this part unless you want the console limited to specific user IDs. It adds a second check on top of the `super_admin` role.

1. In Supabase, open **Authentication**, then **Users**. Select your owner user.
2. Copy the user ID. It is a long code, like `1a2b3c4d-…`. Check the screen, because the label may differ.
3. In Netlify, add `CONSOLE_OWNER_IDS` with the ID as its value. Set the scope to **Functions** only. Do not mark it secret.
4. Deploy the site again. Netlify gives new variable values to the functions only on a new deploy.
5. If you sign in and see "This account can't use Agents", the ID is wrong or has a typo. Fix the value, or delete the variable, then deploy again.

## Part 5: Turn off public sign-ups

Do this after Part 3, or you will lock yourself out.

1. In Supabase, open **Authentication**, then **Sign In / Providers** (or **Providers**, then **Email**).
2. Find the setting **Allow new users to sign up** (it may sit under **User Signups**).
3. Turn it **off**.
4. Keep **Confirm email** turned **on**.

With sign-ups off, a stranger who creates an account cannot use the console. The console also checks the super admin role, so a stranger would get "not authorized" even without this step. Turn it off anyway.

## Part 6: Set email and password sign-in

1. Open **Authentication**, then **Sign In / Providers**, then **Email**.
2. Make sure **Email** is on.
3. Make sure **Confirm email** is on.
4. Select **Save** if you changed anything.

## Part 7: Add Google sign-in (optional)

Skip this part if email and password are enough.

**In Google Cloud:**

1. Go to [console.cloud.google.com](https://console.cloud.google.com/) and sign in.
2. Create a project, or pick one you already have.
3. Open **APIs & Services**, then **OAuth consent screen**. Complete it. Use your site name as the app name. Set the user type to **External**, and add your own email as a test user if the app is in testing mode.
4. Open **Credentials**, then **Create credentials**, then **OAuth client ID**.
5. Choose **Web application**.
6. Under **Authorized redirect URIs**, add exactly this, with your project ID in place of `<project-ref>`:

   ```
   https://<project-ref>.supabase.co/auth/v1/callback
   ```

   The project ref is the part of your Project URL before `.supabase.co`.

   If you use a custom domain, add its callback too (see [Optional: custom domain](#optional-custom-domain-for-supabase)).

7. Select **Create**. Copy the **Client ID** and the **Client secret**.

**In Supabase:**

8. Open **Authentication**, then **Sign In / Providers**, then **Google**.
9. Turn Google on.
10. Paste the **Client ID** and **Client secret** from Google.
11. Select **Save**.

The client secret stays in Supabase. Do not put it in Netlify or in the repo.

Google may create a separate user if the email is not linked. If you sign in with Google and see "not authorized", that user has no role. Run the Part 4 query for that user's email too, or leave that user without the role.

## Part 8: Set the URLs Supabase may send people back to

1. In Supabase, open **Authentication**, then **URL Configuration**.
2. Set **Site URL** to your site's address, for example `https://your-site.netlify.app`. No path, no slash at the end.
3. Under **Redirect URLs**, add exactly this, with your own site address:

   ```
   https://your-site.netlify.app/agents/
   ```

4. Add nothing else. Do not use `*` wildcards. Do not add Deploy Preview addresses to the live project. Supabase returns the signed-in person to the listed addresses only, and wildcards would let other sites receive sign-in codes.
5. Select **Save**.

For local testing, use a separate Supabase project. Do not add `localhost` to the live project. See [local development](local-development.md).

## Part 9: Session length and token rotation

1. Open **Authentication**, then **Sign In / Providers**, or **Authentication** then **Settings**, then find **JWT expiry**.
2. Set **JWT expiry** to `900` seconds (15 minutes). The default is one hour, which is longer than we want.
3. Find **Refresh token rotation** and make sure it is **on**.
4. Select **Save**.

## Part 10: Check that the data API is closed

The project should not expose any tables. The console does not use tables.

1. In Supabase, open **Table Editor**. Check that no tables appear under `public`. If you see tables you did not create, ask the agent team before you do anything.
2. Open **Advisors**, then **Security Advisor** (the name may differ). Check that there are no "RLS disabled" warnings.
3. Optional: if your dashboard has a setting to turn off the **Data API** or **auto-exposed tables**, turn it off.

## Part 11: Two-step sign-in (not set up yet)

Two-step sign-in (TOTP) is recommended in the threat model, but it is **not built** into the console yet. Do not turn it on in Supabase until the agent team confirms the console asks for it. Otherwise you may be locked out of `/agents/`. This is an open decision for you. Tell the agent team if you want it.

## Part 12: Test the sign-in

1. Open `https://your-site.netlify.app/agents/` in a private browser window.
2. Sign in with your email and password, or with Google.
3. Check that the agent list appears.
4. Open a second private window. Go to `/agents/` and try a different account, if you have one. It should show "This account can't use Agents".

If the list does not appear, see Troubleshooting below.

## Optional: custom domain for Supabase

Skip this part. Most owners do. Without a custom domain, set `SUPABASE_URL` to the Project URL and leave `SUPABASE_CUSTOM_DOMAIN` out.

Use this part only if you set up a custom domain for Supabase, for example `https://auth.example.com`.

**What Supabase says.** Source: [Custom domains for Supabase](https://supabase.com/docs/guides/platform/custom-domains). Read 2026-11-30.

- A custom domain is a paid add-on. It needs a paid plan.
- It must be a subdomain, such as `auth.example.com`. A project can have one.
- The project URL, `https://<project-ref>.supabase.co`, keeps working. You do not have to change any app URL.
- Google sign-in needs the callback address of your custom domain too. See step 1.

**Use one setup only.** `SUPABASE_URL` is always the Project URL, even with a custom domain. Your custom domain goes in `SUPABASE_CUSTOM_DOMAIN`.

| Variable in Netlify | Value |
|---|---|
| `SUPABASE_URL` | The Project URL, `https://<project-ref>.supabase.co`. Always this. |
| `SUPABASE_CUSTOM_DOMAIN` | Your custom domain as an `https://` address, with no path and no slash at the end, for example `https://auth.example.com` |

> **Do not** put the custom domain in `SUPABASE_URL`. If `SUPABASE_URL` is the custom domain and the sign-in tokens carry the project issuer, the console rejects them.

1. If you use Google sign-in, open **Google Cloud**, then **Credentials**, then your OAuth client. Under **Authorized redirect URIs**, add both of these. Do this before you activate the custom domain in Supabase:

   ```
   https://<project-ref>.supabase.co/auth/v1/callback
   https://<custom-domain>/auth/v1/callback
   ```

   Replace `<custom-domain>` with your domain, for example `auth.example.com`. Keep both addresses. Google sign-in needs both.

2. In Supabase, set up the custom domain, then activate it. Follow Supabase's current custom domain instructions. Menu names change, so check them first.
3. In Netlify, add `SUPABASE_CUSTOM_DOMAIN` as in the table. Set the scope to **Functions** only. Do not mark it secret. Leave `SUPABASE_URL` as the Project URL.
4. Ask Claude Code, in a pull request, to list both origins in `connect-src` in `netlify.toml`: `https://<project-ref>.supabase.co` and your custom domain. Both must be in the list.
5. In Netlify, open **Deploys**, then select **Trigger deploy**, then **Deploy site**. Netlify gives new variable values to the functions only on a new deploy.
6. Test sign-in. Open `/agents/`, sign in, and send "hello" to one agent. You should get a reply.
7. If the console asks you to sign in again on every request, check the logs for `bad_token_iss`. See Troubleshooting.

**Token issuer.** Supabase's page does not state which issuer the sign-in token carries. It likely stays the project issuer, `https://<project-ref>.supabase.co/auth/v1`. Check it on the Deploy Preview. The console accepts either issuer: the project's, or your custom domain's, `https://<custom-domain>/auth/v1`.

## Go-live step: pin the site's allowed connections to your project

The site's Content Security Policy currently lets the browser connect to any Supabase project (`https://*.supabase.co`). Before go-live, it must allow only your project. This is part of the go-live checklist in [deploy and rollback](deploy-and-rollback.md#go-live-checklist).

1. Ask Claude Code, in a pull request, to change `connect-src` in `netlify.toml` to `https://<project-ref>.supabase.co`. If you use a custom domain, ask for that address to be added too. Both origins must be in the list.
2. Do not edit `netlify.toml` in the Agent Console. Changes to it need a reviewed commit and security sign-off.

## Troubleshooting

| What you see | What to check |
|---|---|
| "That email and password don't match" | Check the email and password. Reset the password in **Authentication**, then **Users**, then the user's menu. |
| "This account can't use Agents" | The Part 4 query did not run for this email, or you signed in with another account. Run the check query again. Sign out and in. |
| "Couldn't reach the server" | Check that `SUPABASE_URL` and `SUPABASE_ANON_KEY` are set in Netlify, with the scope **Functions**. Redeploy after you change them. |
| The console says "not configured" | The console accepts only `https://<project-ref>.supabase.co` as `SUPABASE_URL`. If the error appears, `SUPABASE_URL` is wrong. Check that it is the Project URL, with no path and no slash at the end. Do not put your custom domain there. Redeploy after you change it. See [Optional: custom domain](#optional-custom-domain-for-supabase). |
| The logs show `bad_token_iss`, and the console asks you to sign in again | Check that `SUPABASE_URL` is the Project URL, not your custom domain. Change it if needed, then redeploy and test again. |
| Google sign-in returns to the wrong place | Check the redirect URL in Google Cloud and the Redirect URLs list in Supabase. They must match exactly. |
| Sign-in works, then the console says you are signed out right away | Check **Site URL** and **Redirect URLs**. Check that the address starts with `https://`. |

## Keep it safe

- Keep the owner password and TOTP recovery codes in a password manager.
- If you think the owner account was exposed, change the password, sign out all sessions in Supabase (**Authentication**, then **Users**, then the user's menu), and tell the agent team.
- Set a calendar reminder to check the Supabase settings once a year.

## Where the rules come from

The decision is in [ADR 0002](../adr/0002-supabase-auth-for-console.md). The security checks are in the [console threat model](../security/console-threat-model.md). If this guide and those docs disagree, the docs win. Tell the agent team and this guide gets fixed.
