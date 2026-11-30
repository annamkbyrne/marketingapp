# Set the app's keys in Netlify

Do this once when you set up the site, and again whenever you replace a key. It takes about 10 minutes.

**You need:**
- your Netlify login
- the Claude API key (from the Anthropic Console, under API keys)
- the GitHub token (see "GitHub token" in the README)
- your Supabase project URL and anon key (Supabase → Project Settings → API)

## Steps
1. Sign in to Netlify and open the **solo-journal** site.
2. Go to **Project configuration** → **Environment variables**.
3. Select **Add a variable** → **Add a single variable**.
4. In **Key**, enter `ANTHROPIC_API_KEY`. In **Value**, paste the Claude API key.
5. Under **Scopes**, select **Specific scopes**, then select only **Functions**.
   > This keeps the key out of the build, where site code could print it.
6. For secrets, select **Contains secret values**. Then select **Create variable**.
7. Repeat steps 3 to 6 for each of these:

   | Key | Value | Secret? |
   |---|---|---|
   | `GITHUB_TOKEN` | the fine-grained token | Yes |
   | `SUPABASE_URL` | `https://<project-ref>.supabase.co` | No |
   | `SUPABASE_ANON_KEY` | the **anon** (or publishable) key, never the service role key | No (public by design) |
   | `GITHUB_REPO` | `annamkbyrne/marketingapp` | No |
   | `GITHUB_BRANCH` | `main` | No |

   Add these only if you need them:

   | Key | Value |
   |---|---|
   | `DAILY_TOKEN_BUDGET` | Claude tokens allowed per day. The default is `2000000`. |
   | `SUPABASE_CUSTOM_DOMAIN` | only if you use a Supabase custom domain |
   | `CONSOLE_OWNER_IDS` | comma-separated Supabase user IDs; if set, only these users get in |

8. Go to **Deploys** and select **Trigger deploy** → **Deploy site**, so the functions pick up the new values.

## Check it worked
- Open `/agents/` on the live site and sign in. The agent list should appear.
- Send "hello" to any agent. If you see "The AI service rejected our key", go back to step 4 and paste the key again.

## Clean up
If you see `ADMIN_PASSWORD_HASH`, `MEMBER_PASSWORD_HASH`, `SESSION_SECRET` or `INTERNAL_JOB_SECRET` in the list, delete them. An older version used them and the app no longer reads them.

## Don't
- Don't put any of these values in `netlify.toml` or in a commit.
- Don't set `ALLOW_TEST_OVERRIDES`, `ANTHROPIC_BASE_URL` or `GITHUB_API_URL`. They are for tests only.
- Don't share keys in chat or email. If one leaks, replace it in its own service, then repeat this guide.
