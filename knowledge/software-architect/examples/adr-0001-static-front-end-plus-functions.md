# 0001. Static front end + Netlify Functions, no other servers
Date: 2026-11-29   Status: accepted

## Context
The Solo Journal serves blogs, articles, trainings and downloads to a solo business owner's clients, mostly on phones. It has one owner and a small budget. The only work that needs a server is three things:
- keeping two secrets (the Claude API key and the GitHub token);
- writing to GitHub when the owner approves an agent's change;
- running agent chats and jobs.

Netlify Functions allow 60 s synchronous or streaming, 15 min in the background, and offer Blobs storage. Those limits fit all three.

## Decision
The front end is static (an Astro build to `dist/`, Pagefind search, a service worker for offline). Netlify Functions handle login, agent chat (streaming), agent jobs (background), proposals and approve/commit. Netlify Blobs, with strong consistency, holds sessions, jobs, proposals and usage counters. We run no other servers, no hosted database and no paid content API.

## Consequences
- **Good:** cheap and fast. Readers get CDN-served HTML and offline reading. The attack surface is small, and secrets never reach the browser. Every change deploys and rolls back atomically.
- **Bad:** long agent work needs the job pattern (save progress per turn, resume after retries). Member access is a shared password until individual logins are designed. Two code-based rate-limit rules on the Free plan.
- **Follow-ups:**
  - ADR on individual member logins, once client numbers grow;
  - ADR on Approve opening a PR instead of committing to main, if diffs get large.

## Alternatives considered
- **Hosted CMS plus a server-rendered app:** recurring cost and a bigger surface. Doesn't serve offline better.
- **Calling the Claude API from the browser:** it would expose the key, and Claude refuses browser calls for some organizations.
- **Native app with Capacitor:** not needed now. See docs/02 for the triggers.
