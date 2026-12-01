# Sitemap and navigation

Author: Wren (ux-designer-apple-hig). Wave 1, updated for the editorial redesign (see "Editorial layout spec" below). Implementers: Remy (frontend), Quinn (console).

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
- **Footer** (end of page content): the black `.footer--ink` footer described in "Footer" in the editorial layout spec below (site name, tagline, two link columns that list all six destinations, install links, GitHub, "Made with Claude agents"). Its bottom padding equals tab bar height plus safe area so the last link is never covered, and the black runs to the bottom edge of the page (no light strip under the tab bar).
- The tab bar stays visible on every top-level page and on item pages. Exceptions (HIG: a modal covers the tab bar): the console diff review (full-screen), and any open `<dialog>` sheet.
- Back: item pages and console views show a "Back" button at the top-left of the page content (text plus chevron) that goes to where the user came from; if there is no history (deep link) it goes to the parent (`/library/` or the agent list).
- Keyboard open (a text field is focused on a phone): hide the tab bar while the on-screen keyboard is up so the composer is not squeezed (use `visualViewport` height change). It returns on blur.

### Desktop and wide tablet (768 px and up)

No tab bar. The header holds all six links in one row: Home, Library, How it works, Resources, Guide, Agents. Footer repeats them.

### Markup

- Header: `<header><a href="/">…</a><nav aria-label="Secondary">…</nav></header>`; the mobile two links are this nav.
- Tab bar: `<nav aria-label="Main">` with a `<ul>` of `<a>` links (real links, not buttons). Do not use `role="tablist"`: these are page links.
- Footer: `<footer class="footer--ink"><nav aria-label="Footer">…</nav></footer>`. One `nav` holds both link columns.
- Skip link "Skip to main content" is the first focusable element on every page.
- Four `nav` landmarks have distinct labels: Main, Secondary, Footer, and (Home only) "Browse by type". Nothing else on a page is a `nav`. Filter tags in the Library are a `fieldset`, not a nav.

### Install entry points

| Where | What |
|---|---|
| Android/Chromium, after `beforeinstallprompt` fires | An "Install the app" button inside the Home "Get the app" band, and a second one in the footer. Hidden if installed or event not fired |
| iPhone/iPad, not standalone | Install hint inside the Home "Get the app" band (dismissible; opens the install-hint sheet) and a "How to install" link in the footer. On Home the band replaces the floating hint; on every other page the floating hint stays as it is |
| Both | The Guide has an "Install on your phone" section |

See flows.md section 2 for the exact behaviour.

## Editorial layout spec (wave 4, for Remy)

**Who and what.** Clients on a phone who want to read, learn and download, and who should feel they are in a well-made magazine, not a settings screen. The owner wants an editorial look: big serif headlines with one italic word, small all-caps labels, soft gradient bands, a black footer. We borrow the style and the rhythm only. No images, logos, slogans or layout from the reference. No newsletter form (no backend, no paid APIs): "Browse the library" and "Get the app" take that slot.

**Page rhythm (all pages).** Plain section, then a full-bleed gradient band, then plain, then a band, ending in the black footer. Every section opens the same way: a small all-caps kicker, a serif heading, then content, then at most one text link ("See all..."). One serif display moment per screen (the hero headline, or the mission statement), never two competing ones. Calm reading pages (the library item) get no gradient, only the type.

**Vocabulary (Sable's classes; ask Sable for the ones marked proposed).**

| Need | Class |
|---|---|
| Top-of-page header, warm (pink to yellow) or cool (lavender to blue) | `.hero` + `.hero--warm` or `.hero--cool`; title `.hero__title` with an `<em>`; proposed: `.hero--compact` (shorter, for inner pages), `.hero__kicker`, `.hero__lede` |
| Type label on cards and sections | `.card__kicker` (text in the DOM is sentence case; CSS makes it ALL CAPS) |
| Filter and topic pills | `.tag` |
| Full-bleed gradient band | `.section-band`; proposed: `.section-band__statement` (large serif paragraph) |
| Grid of cards | `.card-grid` (1 column under 600 px, 2 from 600, 3 from 960; never a sideways-scrolling carousel: it breaks at 200% text and hides content) |
| Footer | `.footer--ink` |

Rules for all of them: no text on a gradient below 4.5:1 (Sable gives the pairs, Iris signs off); gradients are static (no animation, no parallax); no decorative images or stickers; italic words use `<em>` only for the one emphasis word and the title still reads fine without the italic; light and dark and increased contrast variants exist for every band (Sable).

**Section head pattern** (used on every Home section and band): `<section aria-labelledby>` with `<h2>` (serif), optional `<p class="card__kicker">` above it, and an optional "See all" link on the right that drops under the heading at 200% text. Link text is unique per section so it makes sense alone (see copy).

### Home (/) in order

1. **Hero** (`.hero.hero--warm`). Kicker "The Solo Journal" (a `<p>`, not a heading). `<h1 class="hero__title">` = "Build a business that *pays* you well" (the italic word is `pays`). Under it, the tagline as a `<p>`: "Resources and tools to help you create a profitable business". Then the sub-line. Buttons: primary "Browse the library" (to `/library/`), secondary text link "How it works". No hero image. The primary button sits in the top half on a phone, which is fine because the tab bar gives the thumb a second route.
2. **Browse by type row.** `<nav aria-label="Browse by type">` with a `<ul>` of four plain text links: Articles, Blog, Trainings, Downloads, each to `/library/?type=article|blog|training|resource`. The row wraps onto more lines (it does not scroll sideways). Each link is at least 44 px high, with visible spacing instead of "|" characters. "Downloads" (not "Resources") because the Resources tab is the link list and two meanings for one word would send people to the wrong place. See copy.md "Decision for the owner".
3. **Start here or Continue** (one of the two, never both).
   - A returning client with a saved lesson on this device sees **Continue where you left off**: one wide card, kicker "Training", title of the lesson, button "Continue lesson {n}: {title}". Source: Remy stores the last opened training slug on the item page (device only, `localStorage`, key `sj-last-lesson`). If no such tracking exists yet, ship only Start here and list Continue as a follow-up.
   - Everyone else sees **Start here**: a `.card-grid` of up to three cards chosen from the content index: (a) lesson 1 of the earliest training series, (b) the newest article, (c) the newest download. Skip any that do not exist. Each card: kicker (type), title, summary, minutes.
4. **Featured grid.** h2 "Latest". `.card-grid` of up to 6 items by `published`, newest first, built at build time from the same data as `/content/index.json`, excluding items already shown in step 3. Card: `.card__kicker` (type, and "Lesson 1 of 2" for trainings), serif title (one link covers the whole card, as today), summary, meta line "7 min · Start". Saved items keep the "Saved for offline" text badge. Text-only cards unless an item has `hero_image` (then the image, with its `hero_alt`, sits above the kicker; 16:9, `loading="lazy"`). "See the whole library" link below the grid. Section is omitted if nothing is left to show.
5. **Mission and trainings band** (`.section-band`). `<h2 class="card__kicker">Trainings</h2>`, then `<p class="section-band__statement">` in the owner's voice: "I want you to finish every page knowing your *next step*. Short lessons, plain words, and tools you can use today." (italic word `next step`), then up to two training cards (lessons in series order, lesson 1 first) in a `.card-grid`, then a button "See all trainings" (to `/library/?type=training`). No trainings yet: the statement stays, the cards go, and the button becomes "Browse the library".
6. **Downloads strip.** h2 "Free downloads". Up to three download cards in a `.card-grid`, each a compact card: kicker "Download", title, file line "PDF, 240 KB" (from `file_type`, `file_size_kb`), the card links to the item page (where Download and Save for offline live). "See all downloads" link (to `/library/?type=resource`). Omitted if there are no downloads.
7. **Get the app band** (`.section-band`, the other gradient direction from step 5). One band, always present, with the existing install logic inside it:
   - Install available (Android/Chromium `beforeinstallprompt` fired, or iPhone/iPad not standalone and not dismissed): h2 "Get the app", body line, then the install action: a button "Install the app" (Android) or a "Show me how" button that opens the existing install-hint sheet (iPhone, with "Not now" to dismiss for 14 days). Plus a secondary "Browse the library" link.
   - Installed, already dismissed, or not installable: h2 "Ready when you are", body line, button "Browse the library". No install text at all.
   - The band never shows an install action it cannot perform, and never shows "Get the app" inside the installed app.
8. **Footer** (below).

Heading order on Home: one `h1` (hero), then `h2` for each section (Latest, Trainings, Free downloads, Get the app / Ready when you are, and the Start here or Continue heading), `h3` for card titles. The "Browse by type" row has no heading; its `nav` label names it.

### Library index (/library/)

- **Editorial header:** `.hero.hero--cool.hero--compact`, kicker "Library", `h1` = "Find your next *step*", one-line intro. The h1 text differs from the tab label on purpose; the kicker repeats the tab label so the page name is still clear. The tab bar marks it current.
- **Search and filters** (same JavaScript behaviour as now, restyled): the search field stays first, labelled "Search the library". The "Type" `fieldset` keeps its radio inputs (All, Blog, Article, Training, Download), each `<label class="tag">`. Selected tag: check mark plus bold plus the filled style (never colour alone); the check survives forced colours. Tags are at least 44 px high and wrap at 200% text.
- **Result list:** `.card-grid` of `.card` with `.card__kicker` = type label (plus "Lesson n of N" for trainings). h2 for each card title (there is no other h2 on this page), as it is now.
- **URL filter:** `/library/?type=training` opens with that tag already selected, the list already filtered, and the live-status line announcing the count once. Unknown values fall back to All. Without JavaScript the full list shows.
- States and copy: unchanged from flows 1.4; empty line sits in a `.card`-width box with the "Clear filters" button.

### Library item (/library/<slug>/)

- **Header** (no gradient): Back button (as now), then `<p class="card__kicker">` (type, plus "Lesson 2 of 2" for trainings, plus minutes), then `<h1>` in the serif display style. Optional italic word: a new optional front-matter field `title_em` (a word or phrase that appears inside `title`); Remy wraps the first match in `<em>`. Absent field = no italic. `<title>`, Pagefind and share text always use the plain title.
- **Outcome box:** directly under the title, a `.panel` (not a gradient) with kicker "You'll leave with" and the `outcome` sentence in larger text. Replaces the bold inline line.
- **Resource items:** the download panel follows the outcome box, as now.
- **Reading measure:** body text (`.prose`) at most 65 characters wide (`max-inline-size: 65ch`), body size at least 1.0625 rem, line height about 1.6, paragraphs 1 to 3 sentences (the content plan's rule). On wider screens the text column is centred; the header and the related grid may use the wider container. Pull quotes, if Hazel adds them, use the serif and stay in the same column.
- **Order after the body:** training "Do this now", Key takeaways, Reflect, previous/next lesson, the single next step button, Related.
- **Related:** `.card-grid` (same cards as the Library, with kicker), heading h2 "Related", omitted when empty.
- **Next step button:** one primary button, full width on phones.

### How it works (/how-it-works/), Resources (/resources/), Guide (/guide/)

Each opens with a compact editorial header (`.hero.hero--compact`, cool or warm alternating: How it works warm, Resources cool, Guide warm), kicker = the page name, and an editorial `h1`:

| Page | Kicker | h1 (italic word) |
|---|---|---|
| How it works | How it works | You stay in *charge* of every change |
| Resources | Resources | Every link in *one* place |
| Guide | Guide | Set it up, *step* by step |

Body content, headings and order stay exactly as in the page outlines below. Changes:
- **How it works:** the five sections keep their h2s. A large serif numeral 1 to 5 sits beside each (decorative, `aria-hidden`; the real list semantics and the h2 text carry the meaning). Text at the reading measure. The five-step approval list stays an `<ol>`. A closing `.section-band` holds the two existing links: "Ready to set it up? Read the Guide." and "See every link on the Resources page."
- **Resources:** groups keep their h2s; each link becomes a plain row (name, one-line purpose, external marker in text). Closing band: "Need the steps? The Guide takes you from nothing to a live app." with a "Read the Guide" button.
- **Guide:** "Jump to a step" list becomes a row of `.tag` links under the header (wrapping). Step h2s stay; `<pre>` blocks keep their Copy button. Closing band: "All set up? Open Agents and say hello." with an "Open Agents" button.
- Each page: bands are the last element of `<main>`; offline, empty and error states are unchanged (they are static pages).

### Footer (every page)

`<footer class="footer--ink">`, black, edge to edge, with these parts in order:

1. **Site name** "The Solo Journal" in the serif (a link to `/`, so it is also the Home link target) and under it the tagline "Resources and tools to help you create a profitable business".
2. **`<nav aria-label="Footer">`** with two columns, each a `<ul>` named by a small all-caps label (`<p>` plus `aria-labelledby` on the list; no headings in the footer so the outline stays clean):
   - **Read:** Library, Articles, Blog, Trainings, Downloads (the last four go to `/library/?type=...`).
   - **The app:** Home, How it works, Resources, Guide, Agents.
   All six destinations are in the footer, as the navigation rules above require. The current page link keeps `aria-current="page"` and a non-colour cue (underline).
3. **Install row:** the "Install the app" button (only when available, as today) and the "How to install" link (opens the install-hint sheet).
4. **Small print:** "Made with Claude agents. Open source." and "The code on GitHub" (external, "opens in a new tab" in its name).

Layout: two columns side by side from 20 rem wide; one column at 200% text or when narrower; from 768 px the site name and tagline sit left and the columns right. Every link at least 44 px high. Focus rings and link colours on black come from Sable's tokens, at 4.5:1 (text) and 3:1 (focus), Iris checks. The footer's bottom padding is `calc(tab-bar-height + env(safe-area-inset-bottom) + space)` on phones, so the last line is never behind the tab bar, and the black reaches the screen edge. From 768 px, where there is no tab bar, normal padding.

### /agents/ (Agent Console)

No layout change. It picks up the new tokens (type, colour, radius) and the new header and footer through `Base.astro`, and nothing else: no hero, no band, no editorial h1. Keep its own `<h1>` per view, its focus rules and all states in flows.md section 2. The page keeps the tab bar rules from the Mobile section. Do not put the serif display style on the diff, the chat bubbles or the confirm sheet: those need the plain, dense type for reading and checking.

### Accessibility and motion for the whole redesign

- Skip link first, then header; landmarks as listed in Markup; exactly one `h1` per page; no skipped heading levels.
- Targets at least 44 px: tags, category links, footer links, buttons, card links (the whole card is one link).
- At 200% text: hero and bands grow in height, nothing is clipped (no fixed heights, no `overflow: hidden` on text), grids drop to one column, tags and the category row wrap.
- Reduced motion: there is no motion in the redesign except the existing sheet and toast fades. Gradients are static.
- Increased contrast and forced colours: band edges and tags get a visible border so shapes are still there without the gradient.
- All text on gradients meets AA (Sable gives pairs; Iris signs off before release).

## Page-by-page purpose and outline

Every page: skip link, header, `<main id="main" tabindex="-1">` with one `<h1>`, footer, tab bar (mobile). Empty, loading, error and offline states for each page are in flows.md; copy is in copy.md. Look and order of sections on Home, the Library, items and the three info pages are in "Editorial layout spec" above; the outlines below say what each page is for and what content it holds.

### / Home
- **Who/goal:** a client opening the app to carry on, or a first-time visitor wanting to know what this is.
- **Outline:** see "Home (/) in order" in the editorial layout spec: hero, Browse by type row, Start here or Continue, Latest, mission and trainings band, free downloads, Get the app band, footer.
- **Offline:** everything cached still works; "Latest" shows last-cached items with "Last updated <date>". Links that are not cached are dimmed with "Needs internet". The `?type=` links need the service worker to match `/library/` ignoring the query string (see Needs in the report).

### /library/
- **Purpose:** find and open content. Fewest taps: search field first, type chips under it.
- **Outline:** h1 "Library"; search field (Pagefind, label "Search the library"); filter tags by type (All, Blog, Article, Training, Download) as a single-select radio group styled as `.tag`; "Filters" button opens a medium-detent sheet for topic, level, minutes; result list of cards (title, type badge as text, summary, minutes, "Saved for offline" text badge when saved); "Saved for offline" section appears at the top when at least one item is saved.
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
