# Sitemap and navigation

Author: Wren (ux-designer-apple-hig). Wave 1. Implementers: Remy (frontend), Quinn (console).

Governing sources: `knowledge/ux-designer-apple-hig/docs/hig-navigation-tab-bars-sheets.md`, `hig-accessibility-for-flows.md`, `docs/02` (install), `docs/04` (console).

## Where this overrides earlier docs

The wave-1 binding decisions supersede these older statements. Quinn and Remy follow this file.

| Older doc says | Now |
|---|---|
| Console at `/console/` | Console is at `/agents/` |
| Console login is one shared password (`/api/auth/login`, `ADMIN_PASSWORD_HASH`) | Sign-in is Supabase (email + password, and Continue with Google). Only users with the `super_admin` role get in. Server-side checks stay as in doc 4 |
| Tab bar: Home, Library, Downloads, Search | Tab bar: Home, Library, Resources, Agents. Search lives inside Library (Pagefind field at the top). Saved-for-offline items are a section on Library, not a tab, until the owner adds Downloads |
| Service worker must never cache `/console/*` | Same rule, applied to `/agents/` data and `/api/*`. The `/agents/` HTML shell may be cached; no console data is ever cached |

Pip must update the service worker rule to the new path (see Needs in the report).

## Sitemap

```
/                    Home
/library/            Library (list, search, filter)
  /library/<slug>/   One item (blog, article, training lesson, resource)
/how-it-works/       How it works
/resources/          Resources (links the project relies on)
/guide/              Guide (step-by-step setup and deploy)
/agents/             Agent Console (sign-in gate)
  (in-page views, one URL, history state):
  list > chat > review > result
/offline/            Offline fallback (served by the service worker only)
```

Console views are screens inside `/agents/`, not separate URLs, so the service worker and robots rules stay simple. Each view pushes a browser history entry (`history.pushState` with a state object), so the system Back button and the in-page Back button do the same thing: chat returns to the agent list, review returns to the chat.

## Navigation model

### Why this split

HIG: a tab bar is for 3 to 5 top-level navigation destinations, uses single-word labels, stays visible while people move between sections, and is for navigation, not actions. "How it works" and "Guide" are read once, early (learn how the app works, set it up); they are not places people come back to daily. Resources is a reference list that clients and the owner come back to. Agents is the owner's daily workspace.

| Destination | Tab bar (mobile) | Header | Footer |
|---|---|---|---|
| Home | yes | wordmark links home | yes |
| Library | yes | desktop | yes |
| Resources | yes | desktop | yes |
| Agents | yes | desktop | yes |
| How it works | no | yes, text link (mobile and desktop) | yes |
| Guide | no | yes, text link (mobile and desktop) | yes |

The footer always lists all six, so every page can reach every page with no JavaScript and one scroll. That also satisfies "header or footer must link to all six".

Why Agents is in the tab bar even though clients never use it: the owner uses it every day on a phone, one tap from anywhere. Clients see a normal tab that opens a plain sign-in panel and a line saying it is for the owner. If the owner prefers it hidden from clients, that is a later config flag; it is not a security control (the gate is the Supabase role).

### Mobile (under 768 px)

- **Top header** (sticky, not in the tab bar): wordmark "The Solo Journal" (link to /) on the left; two text links "How it works" and "Guide" on the right. At 200% text the two links wrap onto a second row under the wordmark; nothing is hidden or truncated.
- **Bottom tab bar** (fixed, above the home indicator, `padding-bottom: env(safe-area-inset-bottom)`): four items, icon above a one-word label: Home, Library, Resources, Agents. Each item at least 44 x 44 pt. The current item has `aria-current="page"`, a filled icon and bold label (not colour only).
- **Footer** (end of page content, above the tab bar's reserved space): the six links in a list, then the GitHub link and "Made with Claude agents" line (see copy). Page bottom padding equals tab bar height plus safe area so the footer is never covered.
- The tab bar stays visible on every top-level page and on item pages. Exceptions (HIG: a modal covers the tab bar): the console diff review (full-screen), and any open `<dialog>` sheet.
- Back: item pages and console views show a "Back" button at the top-left of the page content (text plus chevron) that goes to where the user came from; if there is no history (deep link) it goes to the parent (`/library/` or the agent list).
- Keyboard open (a text field is focused on a phone): hide the tab bar while the on-screen keyboard is up so the composer is not squeezed (use `visualViewport` height change). It returns on blur.

### Desktop and wide tablet (768 px and up)

No tab bar. The header holds all six links in one row: Home, Library, How it works, Resources, Guide, Agents. Footer repeats them.

### Markup

- Header: `<header><a href="/">…</a><nav aria-label="Secondary">…</nav></header>`; the mobile two links are this nav.
- Tab bar: `<nav aria-label="Main">` with a `<ul>` of `<a>` links (real links, not buttons). Do not use `role="tablist"`: these are page links.
- Footer: `<footer><nav aria-label="Footer">…</nav></footer>`.
- Skip link "Skip to main content" is the first focusable element on every page.
- Three `nav` landmarks have distinct labels: Main, Secondary, Footer.

### Install entry points

| Where | What |
|---|---|
| Android/Chromium, after `beforeinstallprompt` fires | An "Install the app" button in the Home page install card, and a second one in the footer. Hidden if installed or event not fired |
| iPhone/iPad, not standalone | Install hint card on Home (dismissible) and a "How to install" link in the footer that opens the install-hint sheet |
| Both | The Guide has an "Install on your phone" section |

See flows.md section 2 for the exact behaviour.

## Page-by-page purpose and outline

Every page: skip link, header, `<main id="main" tabindex="-1">` with one `<h1>`, footer, tab bar (mobile). Empty, loading, error and offline states for each page are in flows.md; copy is in copy.md.

### / Home
- **Who/goal:** a client opening the app to carry on, or a first-time visitor wanting to know what this is.
- **Outline:**
  1. h1 hero: "The Solo Journal" and the tagline "Resources and tools to help you create a profitable business".
  2. Primary button "Browse the library" (goes to /library/); secondary link "How it works".
  3. Install card (platform-specific, dismissible; see flows 2).
  4. "Continue" card: last unfinished training lesson (from the device). Empty: not shown.
  5. "New this week": up to 3 items by `published`.
  6. "Start here": three short tiles linking to Library, Resources, How it works.
- **Offline:** everything cached still works; "New this week" shows last-cached items with "Last updated <date>".

### /library/
- **Purpose:** find and open content. Fewest taps: search field first, type chips under it.
- **Outline:** h1 "Library"; search field (Pagefind, label "Search the library"); filter chips by type (All, Blog, Article, Training, Resource) as a single-select radio group; "Filters" button opens a medium-detent sheet for topic, level, minutes; result list of cards (title, type badge as text, summary, minutes, "Saved for offline" text badge when saved); "Saved for offline" section appears at the top when at least one item is saved.
- **Empty:** no results ("Nothing matches. Clear filters or try another word."). Empty library (no content yet): "No items yet. Check back soon."
- **Offline:** search works on the cached index; items not cached are dimmed with the text "Needs internet".

### /library/<slug>/
- **Purpose:** read or do one item.
- **Outline:** Back; type badge and minutes; h1 title; outcome line; (training only: "Lesson 2 of 6" and previous/next); body; takeaways; action steps (training); reflection prompt with a text area saved on this device; resource file card ("Pricing worksheet, PDF, 240 KB", Download, Save for offline); next step button (`next_step`); related list.
- **Members-only items (`access: members`):** shown as normal to this wave. Gating is out of scope for wave 1; do not build a login for clients.
- **Offline:** if cached, reads normally; otherwise /offline/.

### /how-it-works/
- **Purpose:** explain, in plain words, what the app is and how the owner's AI helpers change it safely. For clients (trust) and the owner (confidence).
- **Outline:** h1; short intro; 5 numbered sections (see copy.md): the app, the agents, how a change gets published, who can sign in, where secrets live; diagram as an ordered list (no image-only content); link to Guide and Resources.
- **Offline:** static, cached.

### /resources/
- **Purpose:** one place for every link the project relies on.
- **Outline:** h1; groups with an h2 each: "This project" (GitHub repo, live demo of the MCP API, Guide), "Platform docs" (Netlify, Supabase, Anthropic/Claude, GitHub REST, MDN PWA, Apple HIG, WCAG), "Tools" (Astro, Pagefind). Each link: name, one-line "what it is for", and an external-link marker in text ("opens in a new tab" in the accessible name).
- **Required links:** https://github.com/annamkbyrne/marketingapp, https://mcp-api.netlify.app/, /guide/. Remy adds the official-doc URLs from `docs/03` sources and `docs/04` sources.
- **Offline:** page cached; external links show a note on tap when offline ("You're offline. This link needs internet.").

### /guide/
- **Purpose:** the owner follows it from nothing to a deployed app.
- **Outline:** h1; "Before you start" checklist; numbered steps with an h2 each: 1 Fork or clone the repo, 2 Create the Netlify site, 3 Set environment variables (names only, never values), 4 Create the Supabase project and make your account `super_admin`, 5 Create the GitHub token (fine-grained, one repo, Contents only), 6 Add the Anthropic API key, 7 Deploy, 8 Install on your phone (Android and iPhone), 9 Try the Agent Console, 10 Roll back a change. A "Jump to step" list at the top. Copyable commands in `<pre>` with a Copy button.
- **Content owner:** Penn (technical-writer) writes the body; this file only fixes the shape. Margo reviews voice.
- **Offline:** cached.

### /agents/
- **Purpose:** the owner chats with agents and approves changes. Full flow in flows.md section 3.
- **Outline by state:** checking session (skeleton) -> signed out panel -> not authorized -> agent list -> chat -> proposal -> review -> confirm -> result.
- **Never cached:** any data from `/api/*`. Offline: shell loads; panel says what needs internet.

### /offline/
- **Purpose:** friendly fallback for an uncached page.
- **Outline:** h1 "You're offline"; one sentence; links to Home, Library (saved items) which are cached; "Try again" button (reload).

## 404
Not in the six, but needed so there is no dead end: h1 "We can't find that page"; links to Home and Library. Remy builds `/404.html`; the service worker serves it for uncached unknown paths online.
