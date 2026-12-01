# The Solo Journal: research and design docs

The Solo Journal is a mobile-first, installable web app (a PWA) where a solo business owner's clients get full access to blogs, articles, trainings and downloadable resources. It is a static site on Netlify with Netlify Functions for the few things that need a server. It also has an **Agent Console**: an owner-only page at `/agents/` (Supabase sign-in, `super_admin` role) where the owner chats with the agents defined in `.claude/agents/` and approves the code or content changes they propose. An approved change is committed to GitHub, and the commit triggers a Netlify redeploy.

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
| 8 | [API interface spec](design/api.md) | Every `/api/*` endpoint: method, path, auth, request, response, errors; the proposal record in Blobs |
| 9 | [Visual spec](design/visual-spec.md) | The editorial magazine style (since 2026-12-01, replacing Liquid Glass): tokens, type, gradient bands, cards, footer, tab bar, contrast |
| 10 | [PWA spec](design/pwa-spec.md) | Manifest, service worker caches (v4), install UI data attributes, offline tests |

### Decision records (`adr/`)

| ADR | Decision |
|---|---|
| [0001](adr/0001-static-front-end-plus-functions.md) | Static front end + Netlify Functions, no other servers |
| [0002](adr/0002-supabase-auth-for-console.md) | Supabase Auth (auth only) for Agent Console sign-in, `super_admin` role check; owner-approved exception to "no other services" |
| [0003](adr/0003-v1-build-decisions.md) | v1: public library, console at `/agents/`, `/api/config` runtime config, mock-friendly base URLs, `knowledge/` not console-writable, background jobs deferred |
| [0004](adr/0004-wave-3-console-decisions.md) | Wave 3 console decisions: no skills in console prompts, text-only hand-off with "Keep going" in the same chat, Blobs compare-and-swap and chat locks, gated test overrides, one shared content schema |

### Owner guides (`guides/`) and project log

| Doc | For |
|---|---|
| [Supabase setup](guides/supabase-setup.md) | Creating the Supabase project, owner account, super admin role, sign-in settings, optional custom domain |
| [Deploy and rollback](guides/deploy-and-rollback.md) | Connecting Netlify, environment variables, GitHub token, go-live checklist, first deploy, checks, rollback |
| [Deploy Preview checks](guides/deploy-preview-checks.md) | Checks to run on a Deploy Preview before go-live |
| [Local development](guides/local-development.md) | Running the site and the functions on your computer, mock logins, tests |
| [Changelog](../CHANGELOG.md) | What changed, by release (Keep a Changelog) |

The owner's step-by-step guide is at [`src/guide/guide.md`](../src/guide/guide.md) and is shown on the site at `/guide/`.

Each agent's own reference notes and worked examples live in [`knowledge/`](../knowledge/README.md).

## Decisions at a glance

- **No paid API for content.** Content is Markdown files in this repository, turned into static pages and a static JSON index at build time. Search uses [Pagefind](https://pagefind.app/) (open source, runs in the browser). [Decap CMS](https://decapcms.org/) (open source) is an optional editing UI for later. The only paid API is the Claude API, used only by the Agent Console.
- **Static first.** Everything a client reads is static HTML, CSS, JS and files, served by Netlify's CDN and cached by a service worker for offline reading.
- **Functions only for secrets and writes**: runtime config, agent list, agent chat, proposals, approve/commit (agent jobs deferred). Console sign-in uses Supabase Auth only (ADR 0002).
- **Secrets never reach the browser.** The Claude API key and the GitHub token live in Netlify environment variables scoped to Functions only.
- **Nothing is committed without a human click.** Agents can only *propose*. The Approve function re-validates every path against an allow-list and commits with a fine-grained token that can reach this one repository only. In v1 the allow-list is library content only (ADR 0004).
- **Long agent work continues in the same chat.** A chat turn streams within the 60-second limit. If it runs out of time or steps, the console shows a "Keep going" card, and the owner selects it to continue in the same chat (ADR 0004 §2). Background jobs are deferred.
- **Models**: agents name a model in their file (`opus`, `sonnet`, `haiku`, or a full ID). The default is `claude-opus-5-5`.

## Open questions for the owner

1. **Member access**: one shared client password, or individual client logins? (Doc 3 lists the options. In v1 the library is public until this is answered; ADR 0003.)
2. **Netlify plan**: Netlify's built-in site Password Protection needs a Pro plan; the design in doc 3 works on the Free plan too.
3. **Widening what agents may change**: in v1 agents can propose changes only to library content (`content/blog`, `content/articles`, `content/trainings`, `content/resources`). Site code, settings, the owner guides and the design docs are out of reach. Adding any folder is a security decision and needs security sign-off.

## How these docs were researched

Read on 2026-11-29 from the official docs: MDN (PWA guides, manifest, service workers), web.dev (Chrome install criteria), WebKit (iOS push, storage policy), Netlify (Functions, background functions, streaming, Blobs, environment variables, rate limiting, build hooks, password protection), Claude API (Messages, models, tool use, streaming), GitHub REST API (repository contents, Git trees, fine-grained tokens, rate limits), W3C WCAG 2.2. Business sources and peer-reviewed studies are cited in doc 1. Netlify plans, limits and prices change; check the linked pages before relying on a number.
