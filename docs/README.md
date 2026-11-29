# The Solo Journal: research and design docs

The Solo Journal is a mobile-first, installable web app (a PWA) where a solo business owner's clients get full access to blogs, articles, trainings and downloadable resources. It is a static site on Netlify with Netlify Functions for the few things that need a server. It also has an **Agent Console**: a password-protected page where the owner chats with the agents defined in `.claude/agents/` and approves the code or content changes they propose. An approved change is committed to GitHub, and the commit triggers a Netlify redeploy.

These docs are the shared context for the expert agents that will build the app. Read them in order. Each one ends with its sources.

| # | Doc | What it decides |
|---|-----|-----------------|
| 1 | [Use case and content model](01-use-case-and-content-model.md) | Who the app is for, the content fields (the "API"), and how each field helps grow a solo business, with sources |
| 2 | [PWA installability: iPhone and Android](02-pwa-installability.md) | What makes it installable on each platform, offline behavior, iOS limits, and when a native wrapper (Capacitor) would be needed |
| 3 | [Architecture: static Netlify site and Functions](03-architecture.md) | Repo layout, build, routes, functions, storage, environment variables, the member gate |
| 4 | [Agent Console: design, security, long jobs](04-agent-console.md) | Listing agents, chat, propose, approve, commit, redeploy; the threat model and controls; staying inside Netlify's time limits |
| 5 | [Testing and accessibility](05-testing-and-accessibility.md) | Unit, function, end-to-end, PWA and offline tests; WCAG 2.2 AA requirements specific to this app |
| 6 | [Expert roster](expert-roster.md) | The agent team: 18 roles, their jobs, and the 42 skills they share |
| 7 | [Agent brains](agent-brains.md) | Each agent's model, first name, personality and knowledge folder |

Each agent's own reference notes and worked examples live in [`knowledge/`](../knowledge/README.md).

## Decisions at a glance

- **No paid API for content.** Content is Markdown files in this repository, turned into static pages and a static JSON index at build time. Search uses [Pagefind](https://pagefind.app/) (open source, runs in the browser). [Decap CMS](https://decapcms.org/) (open source) is an optional editing UI for later. The only paid API is the Claude API, used only by the Agent Console.
- **Static first.** Everything a client reads is static HTML, CSS, JS and files, served by Netlify's CDN and cached by a service worker for offline reading.
- **Functions only for secrets and writes**: login, agent chat, agent jobs, proposals, approve/commit.
- **Secrets never reach the browser.** The Claude API key and the GitHub token live in Netlify environment variables scoped to Functions only.
- **Nothing is committed without a human click.** Agents can only *propose*. The Approve function re-validates every path against an allow-list and commits with a fine-grained token that can reach this one repository only.
- **Long agent work runs in a background function** (up to 15 minutes) that writes progress to Netlify Blobs; the browser polls. Short chat turns stream within the 60-second limit.
- **Models**: agents name a model in their file (`opus`, `sonnet`, `haiku`, or a full ID). The default is `claude-opus-5-5`.

## Open questions for the owner

1. **Member access**: one shared client password, or individual client logins? (Doc 3 recommends starting with a shared password and lists the upgrade path.)
2. **Netlify plan**: Netlify's built-in site Password Protection needs a Pro plan; the design in doc 3 works on the Free plan too.
3. **What agents may change**: doc 4 proposes a starting allow-list (content, styles, page templates). Widening it is a security decision.

## How these docs were researched

Read on 2026-11-29 from the official docs: MDN (PWA guides, manifest, service workers), web.dev (Chrome install criteria), WebKit (iOS push, storage policy), Netlify (Functions, background functions, streaming, Blobs, environment variables, rate limiting, build hooks, password protection), Claude API (Messages, models, tool use, streaming), GitHub REST API (repository contents, Git trees, fine-grained tokens, rate limits), W3C WCAG 2.2. Business sources and peer-reviewed studies are cited in doc 1. Netlify plans, limits and prices change; check the linked pages before relying on a number.
