# Set the app's secret keys in Netlify

Do this once when you set up the site, and again whenever you replace a key. It takes about 10 minutes.

**You need:**
- your Netlify login
- the Claude API key (from the Claude Console)
- the GitHub token (see "Create the GitHub token")

## Steps
1. Sign in to Netlify and open the **solo-journal** site.
2. Go to **Project configuration** → **Environment variables**.
3. Select **Add a variable** → **Add a single variable**.
4. In **Key**, enter `ANTHROPIC_API_KEY`. In **Value**, paste the Claude API key.
5. Under **Scopes**, select **Specific scopes**, then select only **Functions**.
   > This keeps the key out of the build, where site code could print it.
6. Select **Contains secret values**, then **Create variable**.
7. Repeat steps 3 to 6 for each of these keys:

   | Key | Value |
   |---|---|
   | `GITHUB_TOKEN` | the fine-grained token |
   | `GITHUB_REPO` | `annamkbyrne/marketingapp` |
   | `GITHUB_BRANCH` | `main` |
   | `ADMIN_PASSWORD_HASH` | from the setup script |
   | `MEMBER_PASSWORD_HASH` | from the setup script |
   | `SESSION_SECRET` | from the setup script |
   | `INTERNAL_JOB_SECRET` | from the setup script |
   | `DAILY_TOKEN_BUDGET` | for example `2000000` |

8. Go to **Deploys** and select **Trigger deploy** → **Deploy site**, so the functions pick up the new values.

## Check it worked
- Open `/console/` on the live site and log in. The agent list should appear.
- Send "hello" to any agent. If you see "The AI service rejected our key", go back to step 4 and paste the key again.

## Don't
- Don't put any of these values in `netlify.toml` or in a commit.
- Don't share them in chat or email. If one leaks, replace it in its own service, then repeat this guide.
