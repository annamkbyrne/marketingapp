# Flows and states

Author: Wren (ux-designer-apple-hig). Wave 1. For Remy (frontend) and Quinn (console). All strings are keys in `copy.md` (written as `[key]`). Paths and navigation are in `sitemap-and-navigation.md`.

## 0. Rules that apply to every flow

**Users.** Client: on a phone, wants to read, learn or download, often with weak signal. Owner: on a phone between calls, not a developer, wants to know exactly what will change on the site and to approve or refuse it safely.

**Global rules**
- Tap targets at least 44 x 44 CSS px; primary action in the bottom half of the screen on phones.
- No state by colour alone: every status has a word (and an icon where useful).
- At 200% text: layouts stack, button labels wrap, nothing is truncated or hidden, primary actions stay reachable (sticky bars grow to fit; the page scrolls, the sticky bar never exceeds 40% of the viewport height; if it would, it becomes non-sticky and sits at the end of the content).
- Reduced motion: transitions become fades or instant; no streaming caret blink, show a static "Replying" text.
- One sheet (`<dialog>`) at a time. Opening a second closes the first. Sheets have a visible Close or Cancel, Escape closes, focus returns to the trigger.
- Focus: after a route or view change, move focus to the new view's `<h1>` (tabindex -1). After an action that changes content in place, move focus to the result message. Never leave focus on an element that was removed.
- Live regions: one polite `role="status"` region (`#live-status`) and one assertive `role="alert"` region (`#live-alert`) per page, present in the DOM from load, empty. Write to them to announce. Use alert only for errors that block the user. Do not announce streaming tokens.
- Toasts: render inside `#live-status`, stay at least 6 seconds (pause on hover or focus), have a Dismiss button, never hold the only copy of important information (the same text also appears inline).
- Offline detection: `navigator.onLine` plus `online`/`offline` events as a hint only; a failed fetch is the truth. A banner `[offline.banner]` at the top of main, role status, appears on `offline` and disappears on `online`.
- Errors say what happened and what to do, never a status code, never a stack trace, never the name of a secret.

**State checklist (every screen below has all four):** empty, loading, error, offline.

---

## 1. Client flows

### 1.1 First visit to Home

Layout and section order are in `sitemap-and-navigation.md`, "Home (/) in order". Flow here: **who** is a first-time or returning client on a phone; **goal** is to open one thing worth reading, or to carry on.

| Step | User | System | Focus / announcement |
|---|---|---|---|
| 1 | Opens the URL | Home loads: hero, Browse by type row, Start here (or Continue), Latest, trainings band, downloads, Get the app band | Focus at top of document; skip link first |
| 2a | Taps a card in Start here (or Continue) | Item page | Focus to item h1; Back at top-left |
| 2b | Taps "Browse the library" or a type link such as "Trainings" | Library, with that type already selected for a type link | Focus to Library h1; the count is announced once when a type is preselected |
| 3 | Taps an item | Item page | Focus to item h1; Back at top-left |

Taps to a library item from Home: 1 (a Start here or Latest card). Taps to a filtered library: 1 (a type link). Target kept from section 6.

Continue versus Start here: the page shows Continue only if this device has a last opened lesson; otherwise Start here. Never both. A saved lesson that no longer exists in the library is ignored and Start here shows.

| State | What shows |
|---|---|
| Empty | No items published: hero, Browse by type row, mission band (statement and "Browse the library" only) and Get the app band still show; Start here, Latest and Free downloads are left out; one line `[home.empty]` sits where Latest would be. No Continue card |
| Empty (part) | A section with nothing to show (no trainings, no downloads, nothing left after Start here) is left out whole, with its heading. No empty headings, no "coming soon" |
| Loading | Static page, no spinner. Sections render from the build. If a section is ever fetched, show 3 skeleton cards (aria-hidden) and set `aria-busy="true"` on the section |
| Error | Index fetch fails (only if fetched): the section is replaced with `[home.new.error]` and a "Try again" button; hero, type row and bands still work |
| Offline | Banner `[offline.banner]`. Cached sections show; uncached links dimmed with text `[offline.needsInternet]`; the Get the app band hides any install action that cannot work offline (see 1.2) and shows "Browse the library" |

At 200% text: hero and bands grow, the type row wraps, every card grid is one column, buttons wrap. Nothing is clipped.

### 1.1a Get the app band: which version shows

The band is always on Home; what is inside it follows the install logic in 1.2 and 1.3 (no new logic):

| Device state | Band title | Action inside |
|---|---|---|
| Android/Chromium, `beforeinstallprompt` fired, not installed | `[home.app.title]` | `[install.android.button]`, plus link `[home.cta]` |
| iPhone/iPad, not standalone, not dismissed in the last 14 days | `[home.app.title]` | `[install.ios.button]` (opens the install sheet) and `[install.dismiss]`, plus link `[home.cta]` |
| Installed (standalone), dismissed, or no install route | `[home.ready.title]` | Button `[home.cta]` only |
| Offline and install needs the network | `[home.ready.title]` | Button `[home.cta]`; no install text |

After "Not now": the band switches to the last row in place (no layout jump above it); focus moves to the "Ready when you are" heading (`#ready-title`, `tabindex="-1"`); announce `[install.dismissed]` (as 1.3). On Home the iOS hint is not shown (the band is the hint); on other pages it is shown in page flow under the header (not fixed).

### 1.2 Install (Android and other Chromium)

Entry: the Home "Get the app" band (see 1.1a) and the footer button. Shown only after `beforeinstallprompt` fires (Chrome requires engagement first). Pip owns the event handling; this is the UX.

| Step | User | System | Focus / announcement |
|---|---|---|---|
| 1 | Sees card "Install the app" with button `[install.android.button]` | Button is a real `<button>`; event saved, `preventDefault()` called | None (not announced on load; it is not urgent) |
| 2 | Taps the button | Calls `prompt()`; system dialog appears | Focus returns to the button (or card) when the dialog closes |
| 3a | Accepts | Card replaced by `[install.android.done]`; footer button hidden | Announce via `#live-status` |
| 3b | Dismisses | Card stays; text `[install.android.later]`. Do not re-prompt this session. Chrome may throttle; if the button no longer prompts, nothing breaks | No announcement |

| State | What shows |
|---|---|
| Empty (not installable: event never fired, or already installed) | Card not rendered. Footer link "How to install" still opens the sheet with generic instructions `[install.generic.body]` |
| Loading | None |
| Error | `prompt()` throws: show `[install.error]` with the generic instructions inline |
| Offline | Install still works if the app shell is cached; otherwise button disabled with `[install.offline]` |

### 1.3 Install hint (iPhone and iPad)

Shown when: iOS or iPadOS user agent (including iPadOS reporting as Mac with touch), not standalone (`matchMedia('(display-mode: standalone)')` false and `navigator.standalone` not true). Never shown inside the installed app.

| Step | User | System | Focus / announcement |
|---|---|---|---|
| 1 | Opens Home | Inside the Home "Get the app" band: `[install.ios.title]`, `[install.ios.body]`, button `[install.ios.button]` (opens the sheet), button `[install.dismiss]` | Band is not announced |
| 2 | Taps "Show me how" | Medium-detent sheet: three numbered steps with Share icon described in text (`[install.ios.step1]` ...), button `[common.close]` | Focus to sheet heading; sheet labelled by its heading |
| 3 | Closes the sheet | Sheet closes | Focus returns to the "Show me how" button |
| 4 | Taps "Not now" on the card | Card hides; remember on device for 14 days (`localStorage`) | Focus moves to the Home h1; announce `[install.dismissed]` |

Non-Safari iOS browsers (16.4+) also have Add to Home Screen from the Share menu; the same copy applies. On iOS older than 16.4, other browsers cannot install: the sheet adds `[install.ios.oldNote]` (link to open in Safari).

| State | What shows |
|---|---|
| Empty | Already installed or dismissed: nothing. Footer "How to install" still opens the sheet |
| Loading | None |
| Error | None possible (static) |
| Offline | Static text, works |

### 1.4 Library: find and open

| Step | User | System | Focus / announcement |
|---|---|---|---|
| 1 | Opens Library tab | List of items, newest first; search field at top | Focus to h1 |
| 2 | Types in "Search the library" | After 250 ms pause, Pagefind results replace the list | Announce `[library.results.count]` ("12 results") once per pause, via `#live-status` |
| 0 | Arrives from a Home or footer type link (`/library/?type=training`) | The matching tag is already selected, the list is filtered; unknown values fall back to All | Count announced once via `#live-status`; focus to Library h1 |
| 3 | Picks a type tag (radio styled as `.tag`) | List filters; the selected tag shows a check mark, bold text and the filled style. Keyboard: arrow keys move between tags, as for any radio group | Announce result count |
| 4 | Taps "Filters" | Sheet (medium) with topic, level, minutes; buttons `[library.filters.apply]`, `[library.filters.reset]`, `[common.close]` | Focus to sheet heading; on apply, sheet closes, focus returns to Filters button, announce count |
| 5 | Taps a card | Item page | Focus to item h1 |

| State | What shows |
|---|---|
| Empty (no content) | `[library.empty]` |
| Empty (no matches) | `[library.noResults]` with a "Clear filters" button; focus stays in the search field |
| Loading | Search index loads on first focus of the field: field shows `[library.loading]` (status text, not a spinner only) |
| Error | Index failed: `[library.error]` and "Try again"; the unfiltered list from the build still shows |
| Offline | Banner; search runs on the cached index; items not cached dimmed with `[offline.needsInternet]`; tapping one explains why in a toast (and the same text is inline) |

At 200% text: tags wrap onto several lines; the card grid is one column; Filters button is full-width. The editorial header grows; it never clips the h1.

Page header here, and on the item, How it works, Resources and Guide pages, is the editorial header in `sitemap-and-navigation.md` ("Editorial layout spec"). It changes looks only: the focus rule (move focus to the h1 after a route change) and all states are unchanged.

### 1.5 Item page: read, reflect, download

| Step | User | System |
|---|---|---|
| 0 | Lands on the item | Kicker, serif title, outcome box ("You'll leave with"), then the body at a reading width of at most 65 characters | Focus to h1 |
| 1 | Reads | Body, takeaways |
| 2 | Writes in reflection box | Saved on this device on blur; status text `[item.reflection.saved]` in `#live-status` |
| 3 | Taps "Download" on a resource card | Browser download. Label includes type and size |
| 4 | Taps "Save for offline" | Button "Saving..." then "Saved. Remove". Toast `[item.save.done]`. Follows `knowledge/.../save-for-offline-flow.md` exactly (remove, undo, out-of-space, 200% text) |
| 5 | Taps the next step button | Goes to `next_step.href` |

| State | What shows |
|---|---|
| Empty | A section with no content is omitted (no empty headings) |
| Loading | Static page |
| Error | Download fails: `[item.download.error]`; Save fails: `[item.save.error]`; out of space: `[item.save.space]` |
| Offline | Cached item reads. Uncached: /offline/. Download of unsaved file: button disabled with `[offline.needsInternet]` text |

### 1.6 Offline fallback (/offline/)

Reached when a navigation fails and the page is not cached. Shows `[offline.title]`, `[offline.body]`, links to Home and Library, button `[offline.retry]` (reloads). When the browser comes back online the page announces `[offline.backOnline]` and the button label stays the same. Focus on h1 on load.

### 1.7 From a next step to a booked call (/book/)

**Who:** a solo business owner on a phone who has just finished a piece (for example the pricing worksheet) and wants an expert to look at their own offer or price. **Goal:** pick a time for the free 20-minute call with as few taps as possible, knowing what it is and that it is not a trap. Layout, states and the build list are in `sitemap-and-navigation.md`, "Booking page (/book/)"; strings are `book.*` in `copy.md`.

**Entry points.** (1) A library item's `next_step` that points to `/book/` (label "Book a free 20-minute call"). (2) Home section 6b. (3) Desktop header "Book a call". (4) Footer "Book a call" (all pages, phone and desktop). (5) A shared link.

| Step | User | System | Focus / announcement |
|---|---|---|---|
| 1 | Finishes an item and taps the next step button "Book a free 20-minute call" | `/book/` loads (a normal page load) | Focus at the top of the document; skip link first |
| 2 | Reads the hero (who, what, free, 20 minutes) and sees the primary button without scrolling on most phones | Hero button "Book your free 20-minute call" | None |
| 3 | Optional: scrolls Who it's for, What we'll cover, You'll leave with, Before the call, the FAQ | Static text; worksheets are links to their library pages | None |
| 4 | Taps "Book your free 20-minute call" (hero or closing band) | Same tab navigates to the external scheduler | The link's accessible name ends with "(opens booking site)" |
| 5 | Picks a time and confirms on the scheduler | Outside the app. The scheduler sends its own confirmation | Outside the app |
| 6 | Back (at any point before confirming) | Returns to `/book/` | Browser restores scroll position |

**Taps from a finished item to the scheduler:** 2 (next step, then the button). From Home: 2 (the section button, then the booking button). From the desktop header or footer: 2. Target: 3 or fewer.

**Prep is never a gate.** The page says that bringing a filled-in worksheet or a one-page offer is welcome, and that arriving with nothing is fine. No step requires it.

| State | What shows |
|---|---|
| Empty | Not applicable. The page always has content. The nearest case is the Soon state below |
| Loading | Static page, no spinner. Nothing is fetched |
| Error | No request is made. A bad `BOOKING_URL` is treated as Soon (build warning). If the scheduler fails after the tap, Back returns to `/book/` |
| Offline | Page reads from the cache; banner `[offline.banner]`; the booking button is `aria-disabled` and the note under it says `[offline.linkNote]`; re-enabled on `online` (announced once) |

#### Soon state (BOOKING_URL empty)

The page is still useful and never shows a dead button.

| Step | User | System |
|---|---|---|
| 1 | Arrives at `/book/` (header, footer, or a next step link) | Hero shows the `.tag` "Booking opens soon" instead of a button; sections 2 to 6 read as normal |
| 2 | Reaches the closing band | h2 `[book.soon.title]`, `[book.soon.body]`, primary button `[book.soon.browse]` to the Library, secondary link `[book.soon.read]` to the pricing article (left out if that item is missing) |
| 3 | Taps either | Library, or the article. From the article, its own next step continues the journey (Hazel's closes) |

Rules for Soon: no external link on the page; no disabled button; the Home section 6b is omitted; header and footer links stay (they lead to an honest page). When the owner sets `BOOKING_URL`, the next build switches every part to Open with no copy change. Focus and announcements are unchanged (page load). At 200% text the band grows and its buttons stack.

---

## 2. Owner flows: Agent Console at /agents/

The Console is one page with views. The view changes by swapping the content inside `<main>`; the URL stays `/agents/`; each forward move pushes a history entry; Back (system or button) pops one view. Nothing from `/api/*` is ever stored by the service worker, `localStorage` or `sessionStorage`, except the Supabase session that the Supabase client library manages (see 2.1 note) and an in-memory chat.

### 2.0 Auth states at a glance

| State | How it is reached | Shown |
|---|---|---|
| Checking | Page load | Skeleton + `[console.checking]` (status). Max wait 8 s, then Error |
| Signed out | No Supabase session | 2.1 sign-in panel |
| Signed in, not authorized | Session exists, the server says role is not `super_admin` | 2.2 |
| super_admin | Server confirms | 2.3 agent list |
| Session expired | Any `/api/*` call returns 401 | 2.12 |

Authorization is decided by the server (Netlify Function checking the Supabase JWT and role), never by the browser alone. The UI shows what the server answers. Quinn: the first call after load is `GET /api/agents`; 401 means signed out or expired; 403 means not authorized; 200 means super_admin. This keeps one round trip.

Note for Quinn: Supabase's browser client stores its session in browser storage by default. That is the library's behaviour, not a UX choice. Security review (Rook) decides whether to keep it or use an HTTP-only cookie flow. UX is the same either way.

### 2.1 Sign in

Screen: signed-out panel, centred card, h1 `[signin.title]`, one-line explanation `[signin.intro]`.

| Step | User | System | Focus / announcement |
|---|---|---|---|
| 1 | Arrives at /agents/ | Panel with: email field, password field, button `[signin.submit]`, divider `[signin.or]`, button `[signin.google]` | Focus to h1 |
| 2a | Fills email + password, presses `[signin.submit]` (or Enter) | Button disabled, label `[signin.submitting]`, `aria-busy`; fields stay | Status: `[signin.submitting]` |
| 3a | Success | Server checks role; moves to 2.3 or 2.2 | Focus to the new view h1; status `[signin.success]` |
| 2b | Taps `[signin.google]` | Full-page redirect to Google via Supabase, returns to /agents/ | On return: Checking state then 3a |
| E1 | Wrong email or password | Inline error under the form, associated with fields (`aria-describedby`), `[signin.error.credentials]`. The same message for unknown email and wrong password. Fields keep their values except password stays too (do not clear; users with password managers retype less) | `#live-alert`; focus to the email field |
| E2 | Empty or invalid email | Field-level error `[signin.error.email]`; `[signin.error.password]` for empty password | Focus to first invalid field; alert text |
| E3 | Too many tries | `[signin.error.rateLimit]` | alert |
| E4 | Google cancelled or failed | Returns to panel with `[signin.error.google]` | alert, focus to the Google button |
| E5 | Network failure | `[signin.error.network]` | alert |

Form rules: labels always visible (no placeholder-only), `autocomplete="email"` and `"current-password"`, `type="password"` with a "Show password" checkbox (`[signin.showPassword]`), paste allowed, no CAPTCHA, no timed steps. Fields stack at 200% text; buttons full-width, 48 px high. No "Create account" and no "Forgot password" link in wave 1: the owner's account is created in Supabase by the owner (Guide step 4). Text under the form says `[signin.noAccount]`.

| State | What shows |
|---|---|
| Empty | The panel itself is the empty state |
| Loading | Submitting state above; Google redirect shows `[signin.redirecting]` |
| Error | E1 to E5 |
| Offline | Buttons disabled, banner and `[signin.offline]` text under them; fields stay editable |

### 2.2 Signed in but not authorized

Shown when the server answers 403 (signed in, role is not `super_admin`).

| Item | Content |
|---|---|
| h1 | `[notauth.title]` |
| Body | `[notauth.body]` (names the signed-in email so the user knows which account: "You're signed in as {email}.") |
| Buttons | `[notauth.signout]` (primary), link `[notauth.home]` (to /) |
| Focus | h1 on arrival; announce via `#live-alert`: `[notauth.title]` |
| Offline | Sign out still clears the local session; `[notauth.offline]` explains the server session ends when back online |
| Rules | No agent names, no counts, nothing from the console is shown. Do not reveal which role is missing |

After sign out: panel 2.1, focus to its h1, status `[signout.done]`.

### 2.3 Agent list (super_admin)

Header of view: h1 `[agents.title]`, sub-line `[agents.subtitle]`, a "Sign out" button (secondary, top-right; at 200% text moves below the title) showing the signed-in email in small text.

Each agent is a card (`<article>` in a `<ul>`), the whole card's primary action is the button `[agents.chat]` ("Chat with {firstName}"). Card content, in this order:

| Field | Source | Display |
|---|---|---|
| First name | `name` from the roster (Wren, Quinn ...) | h2 |
| Id | file name (`ux-designer-apple-hig`) | small monospace text, label "Id" |
| Model | resolved model | text chip "Model: sonnet" (word, not colour) |
| Personality | `personality` | 2 lines, "Show more" disclosure if longer (button with `aria-expanded`) |
| Knowledge files | list of files in `knowledge/<id>/docs/` and `examples/` | disclosure "Knowledge (4 files)"; collapsed by default; inside: file names grouped by Docs and Examples as a list. Names only, no contents |
| Action | | Button `[agents.chat]` full-width, 48 px high |

Data: Quinn's `GET /api/agents` returns `{ id, firstName, name, description, model, personality, knowledge: { docs: string[], examples: string[] } }`. Needs: first name must come from somewhere server-side (agent file `name` is the id; the first name is in the roster). See report Needs.

| State | What shows |
|---|---|
| Empty | `[agents.empty]` and a link to the Guide |
| Loading | 4 skeleton cards (aria-hidden), `aria-busy="true"` on the list, status `[agents.loading]` |
| Error | `[agents.error]` and "Try again" |
| Offline | `[agents.offline]`; no list (never cached) |

### 2.4 Chat with one agent

Layout: top bar (Back "Agents", then agent first name and model), message list, bottom composer (sticky, above the safe area; the tab bar hides while the field is focused).

| Step | User | System | Focus / announcement |
|---|---|---|---|
| 1 | Taps `[agents.chat]` | Chat view. Agent greeting is not auto-sent. Empty state shows `[chat.empty]` with 3 suggestion buttons `[chat.suggest1..3]` | Focus to the composer? No: to the chat h1 (agent name), so screen readers know where they are. Composer is the next tab stop |
| 2 | Types a message | Send button enabled when text is not empty. Enter inserts a new line; Send button sends (Cmd/Ctrl+Enter also sends) | None |
| 3 | Taps `[chat.send]` | Message appears; composer clears; Send becomes `[chat.stop]` (Stop). Typing indicator "{firstName} is replying" appears with static text under reduced motion | Status (once): `[chat.replying]` |
| 4 | Reply streams | Text appends to one message element (`aria-live="off"`, so tokens are not read). Auto-scroll only if the user is at the bottom; otherwise show a "Jump to latest" button | Nothing per token |
| 5 | Stream ends | Stop becomes Send. Message complete | Status once: `[chat.replied]` ("{firstName} replied.") and a "Read reply" is available by focus order; focus stays in composer |
| 6 | Agent proposes changes | Proposal card inserted below the reply (2.5) | Status: `[proposal.ready]` |

**Stop**
- Tap Stop: abort the fetch, keep the partial text, mark the message with `[chat.stopped]` (text, "Stopped"), restore Send; the partial message can be continued by sending a new message. Focus returns to the composer. Status: `[chat.stopped]`.

**Errors and limits (all inline in the thread, not toasts)**

| Case | Inline message | Actions |
|---|---|---|
| Stream error (`error` event or dropped connection) | `[chat.error.generic]` | "Try again" (resends the last message), keep the partial text above it |
| Agent declined | `[chat.error.declined]` | None; the composer is next, the owner rewords. (Shipped; the "Edit message" button is dropped) |
| Another reply running (429 `busy`) | `[chat.error.busy]` | "Try again" |
| Offline during a reply | `[chat.error.offline]` (Wave 3), partial text kept | "Try again" |
| Reply cut off (max tokens) | `[chat.error.cutoff]` | "Keep going" (`[chat.continue]`; sends "Please continue.") |
| Daily budget reached (429) | `[chat.error.budget]` | None (text explains it resets tomorrow) |
| Rate limited | `[chat.error.rateLimit]` | Retry after 1 minute (button disabled with a countdown as text, updated every 10 s, not announced each time) |
| Session expired (401) | See 2.12 | |
| Offline | Composer disabled, banner, `[chat.offline]`; the typed draft is kept in memory | Re-enabled on `online` |

**Deadline hand-off (about 45 s, or the turn cap). Updated Wave 3 for ADR 0003 §6: no background jobs in v1.**
- The server sends a `handoff` event. UI shows an inline status block, not an error: `[chat.handoff.title]` and `[chat.handoff.body]` (anything already proposed is saved), and a primary button `[chat.handoff.continue]` ("Keep going").
- Tap "Keep going": the block is removed, the chat sends a hidden "Please continue where you left off." (`[chat.handoff.prompt]`, no user bubble) and the agent carries on **in the same chat** with the typing indicator again. It is a normal reply, so Stop, errors, a new proposal card and another hand-off all work the same way. There is no progress block, no polling and no job state.
- The block is announced once via `#live-status`: `[chat.handoff.announce]`.
- Not tapped: the block stays; nothing is lost. The owner may also type a message instead. The conversation is kept in memory for this tab only (a reload clears it; see 2.12).
- Offline: "Keep going" should be disabled with the offline text; if the request fails, the normal "Try again" error shows and retries the same continue message.
- "Keep going" is also the label for the cut-off case (`[chat.continue]`), so the owner learns one word for "carry on".

**One reply at a time.** The server allows one stream per user. If a second starts (another tab or device), the chat shows `[chat.error.busy]` with "Try again" (inline, not an alert-only toast).

**Chat states**

| State | What shows |
|---|---|
| Empty | `[chat.empty]` + suggestions |
| Loading | Typing indicator; skeleton not needed |
| Error | Table above |
| Offline | Composer disabled with reason in text |

At 200% text: composer grows up to 40% of the viewport, then scrolls inside; Send/Stop stays visible beside or below the field (wraps below the field at large sizes). Message bubbles use full width.

### 2.5 Proposal card (in chat)

A card in the thread, `<article aria-labelledby>`: heading "{firstName} proposed {N} changes" (`[proposal.card.title]`), the agent's summary (one or two lines), file count, and one button `[proposal.card.review]` ("Review changes"). No Approve on the card; approving only happens in the review screen.

| Status | Card shows |
|---|---|
| pending | As above |
| committed | "Published" text with check icon plus link `[proposal.viewCommit]` |
| rejected | "Sent back" text (`[proposal.card.rejected]`) |
| conflict | `[proposal.card.conflict]` |
| committing | `[proposal.card.committing]` |

Updates to the card status are announced politely once each.

### 2.6 Review changes (full-screen view, covers the tab bar)

Pushed onto the history stack. Top-left Back (text "Back to chat"). Focus on arrival: the summary h1 (never on Approve).

Content order:
1. h1 `[review.title]` ("Review {N} changes"); line "From {firstName}, {time}"; the agent's summary text.
2. File list (`<ul>`): each row a link/button to the file's diff (anchor on the same page): path, status word ("New", "Changed", "Deleted"), and `+{a} added, -{r} removed` as text.
3. Diff sections, one `<section>` per file, h2 = path, each with:
   - For a new file: all lines marked "+".
   - Deleted: all lines marked "-".
   - Changed: unified diff with 3 lines of context, hunks separated by a line "... {n} unchanged lines".
   - Every line: a leading marker column with `+`, `-` or a space, plus visually hidden text "added" / "removed" / "unchanged"; background tint plus the marker (never colour alone). Line numbers are shown but hidden from the accessibility tree except the number at the start of a hunk.
   - Long lines wrap (`white-space: pre-wrap`; no horizontal scroll at 200%).
   - Files over about 400 changed lines: collapsed by default with `[review.expand]` ("Show all {n} changed lines") button, `aria-expanded`.
4. Bottom bar (sticky, above the safe area): `[review.reject]` ("Send back", destructive style plus the word, outlined) and `[review.approve]` ("Approve...", filled). The ellipsis signals that a confirmation follows. Both 44 px high minimum, side by side; at 200% text they stack. DOM order is Send back then Approve, so stacked, Approve is last (lowest, easiest thumb reach). Gap at least 12 px so they can't be mis-tapped.

Screen reader: file list announces "3 files". Each diff section is reachable by heading navigation. A "Skip to actions" link at the top jumps to the bottom bar.

| State | What shows |
|---|---|
| Empty | Proposal has no changes (should not happen): `[review.empty]` and Back |
| Loading | Skeleton of file list and 2 diff blocks, `aria-busy`, status `[review.loading]` |
| Error | `[review.error]` and "Try again" |
| Offline | Loaded diff stays readable; Approve and Send back disabled with `[review.offline]` shown right above them as text; reconnect enables them. If the load itself failed while offline, the error says so (`[review.error.offline]`) |

Warnings and stale files (Wave 3, shipped):
- **Risky HTML** (server `warnings`, for example `<iframe>`, `<style>`, an inline event handler): a notice with a "!" icon and the word, `[review.warnings]`, at the top of that file's diff. Warnings never block Approve, but the owner must see them. Also repeated in the confirm sheet (`[confirm.warnings]`) and as a "Check this file" tag in the file list, so a warning in file 3 is not missed.
- **Stale file** (the site file changed after the proposal): top notice `[review.stale]` plus a per-file `[review.file.stale]`. Approve stays available (the server decides), and the notice offers `[review.conflict.redo]`.

Edge states that replace the bottom bar (and show a message at the top of the view, role alert on arrival):

| Condition | Message | Actions |
|---|---|---|
| Conflict (main changed since the proposal; server 409 or `conflict`) | `[review.conflict]` | `[review.conflict.redo]` (starts a new chat message asking the agent to redo it, then closes the review to the chat), `[review.discard]` |
| Rejected path (server refuses a path) | `[review.rejectedPath]` plus the list of the refused paths | `[review.discard]` |
| Already approved | `[review.alreadyApproved]` | `[proposal.viewCommit]`, Back |
| Already sent back | `[review.alreadyRejected]` | Back |
| Session expired | 2.12 | |

### 2.7 Send back (Reject)

Reject is lower stakes than Approve and reversible by asking again, so it does not need a sheet. Tap `[review.reject]`:

| Step | System |
|---|---|
| 1 | Both buttons disable; Send back shows `[review.rejecting]` |
| 2 | `POST /api/proposals/:id/reject` succeeds: view returns to the chat, the card shows "Sent back", status `[review.rejected]`, focus on the card's heading |
| E | Fails: inline `[review.reject.error]`, buttons re-enabled; offline: disabled as above |

An optional reason is not in wave 1. After Send back the owner types in chat what to change.

### 2.8 Confirm sheet (Approve)

Tap `[review.approve]` opens one `<dialog>` (modal). HIG: a Done-style action is always paired with Cancel.

| Item | Content |
|---|---|
| Title | `[confirm.title]` ("Approve and publish?") |
| Body | `[confirm.body]` ("{N} files will be committed to the site on GitHub. The site redeploys in about a minute. You can roll back from Netlify.") plus a list of the paths and their status words |
| Buttons | `[confirm.cancel]` ("Cancel") and `[confirm.approve]` ("Approve and commit {N} files") |
| Focus | On open: the title (tabindex -1); Tab order: list, Cancel, Approve. Cancel is first in DOM; Approve is never the default focus and Enter on the dialog does nothing |
| Close | Cancel or Escape: focus returns to `[review.approve]`. (Shipped without a separate Close icon: Cancel is the visible close, so it is accepted.) While "Committing..." is showing, Escape and Cancel do nothing |
| Layout | Full-width bottom sheet on phones, medium height, content scrolls if the path list is long; at 200% text it grows to full height; buttons stack (Approve on the bottom, Cancel above) and stay visible (sticky footer inside the dialog) |

Approve tap:

| Step | System | Announcement |
|---|---|---|
| 1 | Buttons disabled, Approve label `[confirm.approving]`, `aria-busy`. The request sends only the proposal id | Status: `[confirm.approving]` |
| 2 | Success: dialog closes, view goes to the result (2.9) | Status: `[result.committed]` |
| E-conflict | Dialog closes; review shows conflict (2.6) | alert `[review.conflict]` |
| E-rejected path | As 2.6 | alert |
| E-already | As 2.6 | status |
| E-session | Dialog closes; 2.12 | alert |
| E-network | Dialog stays open, inline `[confirm.error.network]`, "Approve and commit {N} files" re-enabled. The server treats a repeated approve as idempotent (409 already approved): UI then shows 2.9. The message must say that trying again is safe | alert |
| E-other | Inline `[confirm.error.generic]`; buttons re-enabled | alert |
| Offline | Approve disabled in the sheet with `[review.offline]`; Cancel works | |

### 2.9 Committed and deploying

Replaces the review view in place (same history entry). h1 `[result.title]` ("Committed {N} files").

| Item | Content |
|---|---|
| Message | `[result.body]` ("Deploying now. The site updates in about a minute.") |
| Status line | "Deploying" with a spinner that stops under reduced motion (text only); after the site build is detected as live or after 3 minutes, shows `[result.mayBeLive]`. Wave 1 does not poll Netlify; show the static text and the links |
| Links | `[proposal.viewCommit]` (GitHub commit URL, new tab), `[result.openSite]` (the site root), `[result.backToChat]` (primary) |
| Focus | On arrival: the h1 (and a status line is announced once). After the confirm sheet closes, focus lands here and not on the old button (which no longer exists) |
| Chat card | Updates to "Published", with a check icon |

| State | What shows |
|---|---|
| Empty | n/a |
| Loading | Between tap and result: 2.8 step 1 |
| Error | Commit succeeded but status fetch failed: `[result.statusError]` and the commit link from the approve response |
| Offline | The result is static; links to GitHub show `[offline.needsInternet]` when tapped offline |

### 2.10 Sign out

Button in the agent list (and chat top bar menu). Tap: immediate, no confirmation (low stakes, reversible). Shows `[signout.done]` on the sign-in panel. If there is an unsent draft or a running chat stream, abort and discard silently (the draft is in memory only). Pending proposals remain on the server (in v1 they are reachable again only by asking the agent; see section 5).

### 2.11 Console offline (whole)

The `/agents/` shell may load from the cache. Everything that needs `/api/*` shows its own offline state above. Global banner `[offline.banner]`. On `online`: banner disappears, status `[offline.backOnline]`, and the current view re-fetches silently if it was in Error or Offline; a chat message that failed to send is not auto-resent (the user taps "Try again").

### 2.12 Session expired

Any `/api/*` response of 401 or a Supabase refresh failure:

| Step | System |
|---|---|
| 1 | Current view stays visible but inert; an overlay panel (a `<dialog>`, modal) shows `[session.expired.title]` and `[session.expired.body]` with button `[session.expired.signin]`. This is the only sheet open; any other sheet is closed first |
| 2 | Alert announced: `[session.expired.title]`; focus to the dialog heading |
| 3 | Tap `[session.expired.signin]`: panel 2.1 with the email pre-filled if known; after success, return to the same view (chat with draft, or review of the same proposal). The proposal and job are on the server, so nothing is lost; the chat transcript in memory is kept as long as the tab is not reloaded |
| E | Not recoverable (reload happened): the in-memory chat and proposal cards are gone. **v1 ships no pending-proposals list** (Wave 3 decision), so the dialog body is `[session.expired.body.proposal]` only when a proposal is open or in this chat; otherwise `[session.expired.body]` (no promise about a proposal). A saved proposal can be reopened only by asking the agent (see section 5 for the follow-up) |

The dialog body must be true: "Your proposal is saved" shows only when the owner was reviewing a proposal or the chat had a proposal card.

### 2.13 Conflict, rejected, already approved: summary

| Server answer | Where it shows | Message key | Allowed actions |
|---|---|---|---|
| `conflict` | Review top banner and chat card | `[review.conflict]` | Ask agent to redo, Discard |
| `rejected_path` | Review top banner | `[review.rejectedPath]` | Discard |
| `already_approved` (409 after committed) | Review top banner or result | `[review.alreadyApproved]` | View commit |
| `already_rejected` | Review top banner | `[review.alreadyRejected]` | Back |
| 429 | Chat inline | `[chat.error.budget]` | None |
| 401 | Dialog | `[session.expired.*]` | Sign in |
| 403 on a console call after load | Switch to 2.2 | `[notauth.*]` | Sign out |

"Discard" (`[review.discard]`) marks the proposal discarded server-side (same endpoint as reject), then returns to chat with `[review.rejected]`.

---

## 3. Accessibility notes and what needs Iris's review

- Diff: marker column plus hidden text; heading structure (h1 view title, h2 per file); skip-to-actions link.
- Streaming: no per-token announcement; one "replying" and one "replied" status.
- Dialog focus: title first, Cancel before Approve, Escape closes, focus returns.
- Contrast and focus rings are Sable's tokens; she must give +/- tint pairs with 3:1 against the surface plus the marker character.
- Touch: 44 px targets; at least 12 px between Send back and Approve.
- Target size 2.5.8 and consistent help 3.2.6: Guide and How it works are in the same place in header and footer on every page.
- Accessible authentication 3.3.8: paste and password managers allowed, no puzzles; Google sign-in is an alternative that needs no typing.
- Please review: 2.6 (diff), 2.8 (confirm), 2.12 (expired dialog), and the install sheet.
- Editorial redesign, please review: text contrast on every gradient band and hero (light, dark, increased contrast); the italic `<em>` word (screen readers may add emphasis; the headline must read fine either way); the "Browse by type" `nav` (fourth landmark, Home only); `.tag` radios (selected state not by colour alone, forced colours, arrow keys); black footer focus ring and link contrast; footer link size (44 px); decorative serif numerals on How it works (`aria-hidden`); text at 200% in hero, bands and the footer columns.

## 4. Wave 3 review: shipped behavior accepted

| Area | Shipped | Verdict |
|---|---|---|
| Hand-off | "Keep going" continues in the same chat, no job | Accepted; replaces 2.4a (removed) |
| Console offline banner | Reuses "Saved items still open." | Change to `[console.offline]`: nothing in the console is saved offline |
| Confirm sheet | Cancel then "Approve and commit N files"; focus on title; Enter does not approve | Matches 2.8 |
| Review focus | Heading, never Approve | Matches 2.6 |
| Reject, Discard | "Sent back" for both | Accepted |

## 5. Pending proposals after a reload (v1 gap and follow-up)

v1 has no list of pending proposals. After a reload, the chat and its proposal cards are gone, and the proposal stays saved on the server. The owner can reopen it only by asking the agent, which is a dead end if the agent cannot look it up. That is acceptable for v1 (single owner, proposals are reviewed within minutes, nothing is lost or published by accident, and the confirm step is unaffected) only if the copy never overpromises. Minimal follow-up for the next release: a "Waiting for your review" section at the top of the agent list, filled from the pending-proposals endpoint (`GET /api/proposals?status=pending`; not verified to exist), one row per proposal reusing the proposal card (agent first name, summary, file count, "Review changes") and the existing review view, which already loads by proposal id. Empty: the section is not shown. Error: the section shows `[common.tryAgain]` and the agent list still works. Offline: the section is hidden.

## 6. Prototype / walkthrough plan

Before polish, a 10-minute paper walkthrough on a phone with Remy's first build, three tasks: (1) "Find a training and save the worksheet offline", (2) "Install the app on your iPhone", (3) "Ask Wren's colleague to draft a post and publish it". Count taps: target is 3 taps or fewer to open a library item from Home, 2 taps from the agent list to a first message, 2 taps from a proposal card to the confirm sheet.
