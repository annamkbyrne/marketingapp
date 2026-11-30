# The Solo Journal: visual spec

Owner: Sable (ui-designer-apple-liquid-glass). Files: `src/styles/tokens.css`, `src/styles/components.css`.
Style: Apple-inspired Liquid Glass rebuilt for the web (original work, no Apple assets, icons or trademarks).

## 1. Principles

1. **Glass is the controls layer only.** Tab bar, toasts and sheets use glass. Header, footer, cards, chat bubbles, diffs, forms and all reading text are solid. At most two glass layers are visible at once (tab bar plus a toast, or tab bar plus the sheet).
2. **Legibility first.** Every glass component keeps text at 4.5:1 over the worst backdrop (section 5) and falls back to a solid surface for reduced transparency, increased contrast, slow displays (`update: slow`), no `backdrop-filter`, or `<html data-glass="off">`.
3. **Never color alone.** Active tab = pill + color + `aria-current`. Diff = `+`/`−` sign + hidden "Added:"/"Removed:" text. Errors = icon + words + thicker border. Models = written name + a distinct shape. Selected agent = thicker border + `aria-pressed`.
4. **Motion explains.** transform and opacity only, 160 to 320 ms, ease-out in. Reduced motion: fades only, no looping animation.
5. Body 17 px, minimum 11 px, controls at least 44 px, system font stack (no SF font files shipped).

## 2. Setup for Remy

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#f7f7f5">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0f1113">
```
Import `tokens.css` then `components.css`. Page shell: `a.skip-link`, `header.site-header`, `main#main.app-main`, `footer.site-footer`, `nav.tabbar`, and an empty `div.toast-region` (live region, see Toasts). The tab bar is `position: fixed`; `.app-main` and `scroll-padding` already reserve its space (`--tabbar-clearance`), so focused elements are never hidden under it or under the sticky header.

## 3. Components and markup

### Skip link, header, footer
```html
<a class="skip-link" href="#main">Skip to content</a>
<header class="site-header">
  <div class="site-header__inner">
    <a class="site-header__brand" href="/">The Solo Journal</a>
    <nav class="site-header__nav" aria-label="More"><ul>
      <li><a href="/how-it-works/">How it works</a></li>
      <li><a href="/guide/">Guide</a></li>
    </ul></nav>
  </div>
</header>
<footer class="site-footer"><div class="site-footer__inner">
  <nav class="site-footer__nav" aria-label="Footer"><ul>
    <li><a href="/how-it-works/">How it works</a></li><li><a href="/guide/">Guide</a></li>
  </ul></nav>
  <p>Resources and tools to help you create a profitable business.</p>
</div></footer>
```
Header and footer are solid on purpose (calm chrome, saves a glass layer). Current page link gets `aria-current="page"`.

Wave 3 accessibility fixes: the footer inner has bottom padding of `--tabbar-clearance + --space-4` so the last line (GitHub link, install button) scrolls clear of the fixed tab bar. The tab bar is shown at every width, so this is not conditional. The header and its nav wrap at 200% text (no horizontal scroll at 320 px). Under `@media (max-height: 40rem)` (short viewport, landscape phone, large text or zoom) the header becomes `position: static` and `scroll-padding-top` drops to 16 px, so a tall wrapped header can never cover a focused element. Chosen over raising `scroll-padding-top` because the padding would need to be as tall as the wrapped header, which would eat most of a short screen. Tokens: `--tabbar-h` is the content box; `--tabbar-total` (+2 px for the 1 px borders) is used for the clearance and the toast offset.

Fix round (Iris audit, S8): `--header-h` (3.5rem) and `--tabbar-h` (3.75rem) are now in rem, so `--tabbar-total` and `--tabbar-clearance` scale with the user's text size. They equal 56 px and 60 px (62 px total) at the default 16 px root, so nothing changes at 100%. The tab link's `min-height` derives from `--tabbar-h`, so the bar and the clearance grow together at 200% text and the sticky bars can no longer overlap the action bar. At 200% the bar is about 122 px tall by design (it is chrome that follows text size). `.chat-compose` also becomes `position: static` under `@media (max-height: 40rem)`, the same rule as the header. Limit: rem follows root font size (browser text-size setting, Firefox text-only zoom, iOS Dynamic Type); a test that enlarges text by overriding font-size on individual elements, not on `html`, will not scale the bar.

Fix round 2 (Iris re-test, findings 2 and 3, plus a note). Not run in a browser (no shell in this session): Iris to re-test at 320, 375 and 390 px with 200% root text.
- **Finding 2 (2.4.11, blocking): scroll padding vs the wrapped header.** At 390 px the header wraps to two rows (93 px) but `scroll-padding-top` used `--header-h` (56 px, one row), so 72 px in total, and Shift+Tab left a focused link under the header. New token `--header-scroll-pad: 6rem` (96 px at 100%, scales with text) replaces `--header-h` in the `html` rule: 96 + 16 gap + safe-area = 112 px against a 93 px header. The header's look is unchanged (it still uses `--header-h` for its minimum height). The `@media (max-height: 40rem)` rule that makes the header static and sets `scroll-padding-top: var(--space-4)` is later in the file and still wins, so at 200% text on a phone (the media query is in rem, so 40rem is 1280 px, taller than any phone) the header is static and nothing needs clearing. If the header ever wraps to three rows at 100% text, raise the token, not `--header-h`.
- **Finding 3 (1.4.4, 1.4.10): tab bar at 200% text.** Root cause: the grid items are the `<li>`s, and with `1fr` their automatic minimum was the widest unbreakable label, so four tabs asked for 355 px whatever the viewport. Now `grid-auto-columns: minmax(0, 1fr)`, `.tabbar__list > li { min-width: 0 }`, `.tabbar__label { overflow-wrap: anywhere; text-align: center }`, link `min-width: min(44px, 100%)`. Under `@media (max-width: 19rem)` (304 px at 100%, so no phone is affected; 608 px at 200%) the bar's side margin is 8 px and its padding 2 px, which gives each tab about 75 px at 320 px. Long labels such as "Resources" still break mid-word at 200% on a 320 px screen; that is the accepted trade for no sideways scroll and no clipped tab. Link `min-height` is unchanged (44 px target kept; the bar is taller at 200% as before). 100% text is pixel-identical.
- **Note: inline code.** `:not(pre) > code { overflow-wrap: anywhere }` stops long inline paths and URLs forcing sideways scroll at 320 px and 200% text. `pre` keeps its own `overflow-x: auto`; `.diff__code` is `white-space: pre`, so it is not affected.
- **Open (not changed):** `.offline-banner` sticks at `top: --header-h + safe-area`, so on a wrapped header (390 px and narrower) its top edge sits under the header (93 px vs 56 px). It is a non-focusable status line, so 2.4.11 is not affected, but the first lines can be hidden. Fixing it means using a measured header height from script, or making the banner non-sticky; Remy and Wren to decide.

### Glass tab bar (4 tabs: Home, Library, Resources, Agents)
```html
<nav class="tabbar" aria-label="Main"><ul class="tabbar__list">
  <li><a class="tabbar__link" href="/" aria-current="page">
    <svg class="tabbar__icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 3 2 11h3v9h5v-6h4v6h5v-9h3z"/></svg>
    <span class="tabbar__label">Home</span></a></li>
  <!-- Library, Resources, Agents: same structure, other icon -->
</ul></nav>
```
Safe areas: bottom offset is `max(12px, env(safe-area-inset-bottom))`, side margins respect left/right insets. Width capped at 30rem and centered on larger screens. Single-word labels, always visible. Wren decides final links; the grid adapts to 3 to 5 tabs.

### Buttons
```html
<button class="btn btn--primary" type="button">Approve and publish</button>
<button class="btn btn--secondary" type="button">Continue with Google</button>
<button class="btn btn--destructive" type="button">Reject</button>
<button class="btn btn--primary btn--block" type="submit" aria-busy="true"><span class="spinner" aria-hidden="true"></span>Signing in</button>
<button class="icon-btn" type="button" aria-label="Close"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="m6 6 12 12M18 6 6 18" stroke="currentColor" stroke-width="2" fill="none"/></svg></button>
```
Disabled uses the `disabled` attribute or `aria-disabled="true"` and a sunken surface with muted text (still legible). I did not use Google's logo; use Google's current sign-in branding rules when Remy builds the button (Needs below).

### Cards
```html
<article class="card card--article">
  <img class="card__media" src="..." alt="Hero alt text" width="640" height="360" loading="lazy">
  <div class="card__body">
    <p class="card__meta">Article · 7 min</p>
    <h3 class="card__title"><a class="card__link" href="/library/price-your-offer/">Price your first offer</a></h3>
    <p class="card__summary">You leave with a price and a one-line justification.</p>
  </div>
</article>

<button class="card card--agent" type="button" aria-pressed="false">
  <span class="agent-card__avatar" aria-hidden="true">S</span>
  <span class="agent-card__name">Sable <span class="badge badge--sonnet">Sonnet</span></span>
  <span class="agent-card__personality">A quiet perfectionist with an eye for light.</span>
  <ul class="agent-card__knowledge"><li>Knowledge: Apple HIG, WCAG</li></ul>
</button>

<section class="panel stack" aria-labelledby="signin">
  <h2 id="signin">Sign in</h2> ... fields ...
  <p class="divider" role="separator">or</p>
  <button class="btn btn--secondary btn--block" type="button">Continue with Google</button>
</section>
```
Article cards have one tab stop (stretched link); the focus ring is drawn on the card. Content images keep explicit width/height (no layout shift), 16:9 box.

### Forms
```html
<div class="field">
  <label class="label" for="email">Email</label>
  <input class="input" id="email" type="email" autocomplete="email" aria-invalid="true" aria-describedby="email-err">
  <p class="field__error" id="email-err"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M12 2 1 21h22zm-1 7h2v6h-2zm0 8h2v2h-2z"/></svg><span>Enter a valid email address.</span></p>
</div>
```
Inputs are 17 px (no iOS zoom), border at least 3:1. Hints use `.field__hint` and `aria-describedby`.

### Badges
```html
<span class="badge badge--opus">Opus</span>   <!-- diamond -->
<span class="badge badge--sonnet">Sonnet</span> <!-- circle -->
<span class="badge badge--haiku">Haiku</span>  <!-- triangle -->
```

### Toasts (glass, thick)
```html
<div class="toast-region" role="status" aria-live="polite">
  <div class="toast toast--success">
    <svg class="icon toast__icon" aria-hidden="true" viewBox="0 0 24 24"><path d="M9 16.2 4.8 12l-1.4 1.4L9 19 21 7l-1.4-1.4z"/></svg>
    <p class="toast__text">Approved. Your change is being published.</p>
    <button class="icon-btn toast__action" type="button" aria-label="Dismiss">...</button>
  </div>
</div>
```
Variants: `toast--success`, `toast--error`, `toast--info`. Keep errors on screen until dismissed. Sits above the tab bar.

### Sheet / confirm dialog (native `<dialog>`, glass thick)
```html
<dialog class="sheet" aria-labelledby="confirm-title">
  <div class="sheet__content">
    <span class="sheet__grabber" aria-hidden="true"></span>
    <h2 class="sheet__title" id="confirm-title">Publish this change?</h2>
    <p class="sheet__body">Approving commits 2 files to GitHub and redeploys the site.</p>
    <div class="sheet__actions">
      <button class="btn btn--primary" type="button">Approve and commit</button>
      <button class="btn btn--secondary" type="button">Keep reviewing</button>
    </div>
  </div>
</dialog>
```
Open with `showModal()` (focus trap, Escape, backdrop come free). Bottom sheet on phones, centered card at 48rem+. The page behind does not scroll (`body:has(dialog[open])`). Entry animates; exit is instant (CSS-only dialogs cannot animate close without JS). Destructive confirmations put the destructive button in `btn--destructive`.

### Chat
```html
<ol class="chat" aria-label="Conversation">
  <li class="bubble bubble--user"><span class="bubble__who">You</span><span class="bubble__text">Tighten the home hero.</span></li>
  <li class="bubble bubble--agent"><span class="bubble__who">Remy</span><span class="bubble__text">On it.</span></li>
  <li class="bubble bubble--agent" aria-busy="true"><span class="bubble__who">Remy</span>
    <span class="typing" aria-hidden="true"><span></span><span></span><span></span></span></li>
</ol>
<form class="chat-compose"><label class="sr-only" for="msg">Message</label>
  <textarea class="textarea" id="msg" rows="1"></textarea><button class="btn btn--primary" type="submit">Send</button></form>
```
Announce "Remy is replying" once in a polite live region, not per token. The composer is solid (not glass) to hold the glass budget.

### Diff view
```html
<section class="diff" aria-label="Changes to src/pages/index.astro">
  <div class="diff__file"><span class="diff__path">src/pages/index.astro</span><span class="diff__counts">2 added, 1 removed</span></div>
  <div class="diff__scroll" tabindex="0" role="region" aria-label="Diff for src/pages/index.astro">
    <div class="diff__body">
      <div class="diff__row diff__row--ctx"><span class="diff__num">12</span><span class="diff__sign"> </span><code class="diff__code">&lt;h1&gt;</code></div>
      <div class="diff__row diff__row--del"><span class="diff__num">13</span><span class="diff__sign" aria-hidden="true">−</span><code class="diff__code"><span class="sr-only">Removed: </span>Old tagline</code></div>
      <div class="diff__row diff__row--add"><span class="diff__num">13</span><span class="diff__sign" aria-hidden="true">+</span><code class="diff__code"><span class="sr-only">Added: </span>Resources and tools to help you create a profitable business</code></div>
    </div>
  </div>
</section>
```
Use the real minus U+2212. Monospace 13 px, horizontal scroll for long lines (keyboard reachable). Counts are written in words.

### Banners and states
```html
<aside class="install-banner" aria-label="Install the app">
  <p class="install-banner__text"><strong>Install The Solo Journal</strong><br><span class="muted">Open it from your home screen, even offline.</span></p>
  <div class="install-banner__actions"><button class="btn btn--primary" type="button">Install</button><button class="btn btn--secondary" type="button">Not now</button></div>
</aside>
<div class="offline-banner" role="status"><svg class="icon" aria-hidden="true" viewBox="0 0 24 24">...</svg><span>You're offline. Showing saved pages.</span></div>
<div class="empty-state"><svg class="icon" aria-hidden="true" ...></svg><h1>You're offline</h1><p class="muted">This page isn't saved yet.</p><a class="btn btn--primary" href="/">Back to Home</a></div>
```
On iOS (no install prompt) the install banner holds the Share, Add to Home Screen instructions as text (Pip and Wren own the logic).

### Filter chips (single choice) and link lists
```html
<fieldset class="chips"><legend class="label">Type</legend>
  <label class="chip"><input type="radio" name="type" value="all" class="visually-hidden" checked><span>All</span></label>
  <label class="chip"><input type="radio" name="type" value="blog" class="visually-hidden"><span>Blog</span></label>
</fieldset>
<ul class="link-list"><li><a href="https://example.com/a-very-long-url">Link text</a></li></ul>
```
Structure is `label.chip > input[type=radio].visually-hidden + span`; the input must come first (the CSS uses `input:checked + span`). The page lays out the group (`.chips` is page-scoped: flex, wrap, `gap: var(--space-2)`). Checked state = tint, accent border, semibold and a leading check mark (so it is not colour alone). In forced-colors mode the checked chip gets a 2 px `Highlight` outline, and focus a 3 px one. `.visually-hidden` is an alias of `.sr-only` (the input stays focusable and in the accessibility tree). `.link-list a` is an inline-flex 44 px target with `overflow-wrap: anywhere`.

### Reading content
Wrap article and lesson body in `<div class="prose">` inside `.container`. Solid surface, 65ch measure, underlined links, never glass. Text over a hero image needs a solid or at least 35% dark overlay and `hero_alt`.

## 4. Icon and artwork spec (Pip renders the PNGs)

Original mark: an open journal with a single gold sun ("solo") above it. Not derived from any Apple asset.

| Asset | Size | Notes |
|---|---|---|
| `icon-192.png` | 192×192 | purpose `any`, mark scale 1.2 |
| `icon-512.png` | 512×512 | purpose `any`, mark scale 1.2 |
| `icon-maskable-512.png` | 512×512 | purpose `maskable`, full-bleed background, mark scale 1.0 |
| `apple-touch-icon.png` | 180×180 | opaque, full-bleed square (iOS rounds it), mark scale 1.2 |

Colors: background gradient `#2a4d7c` (top left) to `#1f3a5f` (bottom right), 160°; pages `#f7f7f5`; sun `#d9a441`; spine `#1f3a5f`. Pages on background 10.7:1, sun on background 5.1:1 (graphical objects need 3:1).

Artwork on a 512 grid, centered on (256, 256):
```svg
<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 512 512">
  <defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1" gradientTransform="rotate(-20 .5 .5)">
    <stop offset="0" stop-color="#2a4d7c"/><stop offset="1" stop-color="#1f3a5f"/></linearGradient></defs>
  <rect width="512" height="512" fill="url(#g)"/>
  <g><!-- scale about (256,256): 1.2 for any/apple-touch, 1.0 for maskable -->
    <path d="M256 365 120 327v-92l136 38z" fill="#f7f7f5"/>
    <path d="M256 365 392 327v-92l-136 38z" fill="#f7f7f5"/>
    <path d="M256 273v92" stroke="#1f3a5f" stroke-width="8"/>
    <circle cx="256" cy="191" r="44" fill="#d9a441"/>
  </g>
</svg>
```
Safe zone: maskable icons must keep the mark inside the central circle of radius 0.4 × 512 = 204.8 px. The farthest mark point is 153 px from center at scale 1.0 (184 px at 1.2, used only on non-maskable icons). Do not add rounded corners or transparency anywhere; the OS masks the shape.

Splash and theme: `background_color` `#f7f7f5`, `theme_color` `#f7f7f5` (matches the solid header; dark variant via the media meta tags above). iOS splash screens are optional; if Pip generates them, use `#f7f7f5` or `#0f1113` with the 1.0 mark centered at 25% of the short side.

UI icons: inline SVG, `fill="currentColor"`, `aria-hidden="true"` when decorative, 24 px grid, 1.5rem. Icon-only buttons carry `aria-label`.

## 5. Contrast table (WCAG 2.2 relative luminance)

Method: computed by hand from the sRGB to linear formula, rounded to two decimals; NOT run through a tool (no shell in this session). Accessibility-specialist or Tess should re-verify with `knowledge/…/glass.spec.mjs` style tests. Every text pair is held to 4.5:1; non-text pairs to 3:1.

Relative luminance L used: light bg `#f7f7f5` 0.929, surface `#fff` 1.000, sunken `#efefec` 0.861, text `#141414` 0.0070, muted `#4a4a4a` 0.0685, accent `#1f3a5f` 0.0415, danger `#a1261b` 0.0904. Dark bg `#0f1113` 0.0055, surface `#1a1d21` 0.0121, sunken `#23272c` 0.0199, text `#f2f2f2` 0.888, muted `#c4c4c4` 0.552, accent `#9cc3ff` 0.533, danger `#ff8a80` 0.410.

### Solid surfaces

| Text on background | Light | Dark |
|---|---|---|
| text on bg | 17.2 | 16.9 |
| text on surface | 18.4 | 15.1 |
| text on sunken (agent bubble, badge, code) | 16.0 | 13.4 |
| muted on bg | 8.3 | 10.9 |
| muted on surface | 8.9 | 9.7 |
| muted on sunken | 7.7 | 8.6 |
| accent (links, active nav) on bg | 10.7 | 10.5 |
| accent on surface | 11.5 | 9.4 |
| accent on sunken | 10.0 | 8.3 |
| accent on accent-tint pill over bg (header and footer nav, approx.) | 8.4 | 8.1 |
| danger (errors) on bg | 7.0 | 8.3 |
| danger on surface | 7.5 | 7.4 |
| danger on sunken | 6.5 | 6.6 |
| on-accent on accent (primary button, user bubble) | 11.5 (`#fff` on `#1f3a5f`) | 10.5 (`#0f1113` on `#9cc3ff`) |
| on-danger on danger (destructive button) | 7.5 (`#fff` on `#a1261b`) | 8.3 (`#0f1113` on `#ff8a80`) |
| text on warn banner | 16.8 (`#fff4d6`) | 11.9 (`#3a2e0d`) |
| muted on warn banner | 8.1 | 7.6 |

Non-text (need 3:1)

| Element | Light | Dark |
|---|---|---|
| border-strong on surface / bg / sunken | 4.5 / 4.2 / 3.9 (`#767676`) | 3.8 / 4.3 / 3.4 (`#787878`) |
| focus ring on bg / surface | 5.7 / 6.1 (`#0a5bd3`) | 9.1 / 8.1 (`#8ab4ff`) |
| success icon on surface | 7.4 (`#14632b`) | 11.2 (`#7ee89a`) |

### Diff

| Pair | Light | Dark |
|---|---|---|
| code text on added row | 15.9 | 12.8 |
| code text on removed row | 15.1 | 14.4 |
| sign `+` on added row | 6.3 (`#14632b` on `#dff3e3`) | 9.5 (`#7ee89a` on `#12301b`) |
| sign `−` on removed row | 6.1 (`#a1261b` on `#fbe3e0`) | 7.1 (`#ff8a80` on `#3a1614`) |
| line numbers (muted) on added / removed | 7.6 / 7.2 | 8.2 / 9.2 |

### Glass (worst case; backdrop blur only averages colors, so the extremes bound it)

Light glass is white at 0.82 (tab bar) or 0.92 (toast, sheet). Its worst backdrop is `#000` (dark text on the darkest result). Dark glass is `#1a1d21` at 0.88 or 0.94; its worst backdrop is `#fff`. Brand colors `#d9a441` and `#1f3a5f` always sit between the extremes, so they give equal or better ratios in each theme (checked for light: they blend lighter than `#000`; for dark: they blend darker than `#fff`).

| Text | Light, regular 0.82 over `#000` (bg ≈ #d1d1d1, L 0.637) | Light, thick 0.92 over `#000` (L 0.831) | Dark, regular 0.88 over `#fff` (L 0.0394) | Dark, thick 0.94 over `#fff` (L 0.0238) |
|---|---|---|---|---|
| text | 12.1 | 15.5 | 10.5 | 12.7 |
| muted (inactive tab label) | 5.8 | 7.4 | 6.7 | 8.2 |
| accent | 7.5 | 9.6 | 6.5 | 7.9 |
| accent on active-tab pill (14% tint) | 6.0 | n/a | 4.9 | n/a |
| danger | 4.9 | 6.3 | 5.2 | 6.2 |
| focus ring (3:1 needed) | 4.0 | 5.1 | 5.6 | 6.8 |

Over `#fff` (light) and `#000` (dark) the glass is at its best: light text 18.4 and 15.1 on the fallback surfaces apply as in the solid table. The hover state (14% gray) lowers the worst-case inactive label ratio to about 5.2 (light) and 5.8 (dark), still above 4.5.

Solid fallbacks (reduced transparency, more contrast, slow, no backdrop-filter) use `--color-surface`, so the "text on surface" rows above apply. Tab-bar active pill on solid: accent 8.9 light and 7.0 dark.

### Increase Contrast (`prefers-contrast: more`)

Text becomes `#000` light and `#fff` dark; muted becomes `#333` light (12.6 on white, 11.8 on bg) and `#e6e6e6` dark (13.6 on surface, 15.2 on bg). Borders become full text color, focus ring grows to 4 px, glass becomes solid. Forced colors: system colors, borders kept, the active tab gets a `Highlight` outline.

Forced-colors buttons (fix B1): every `.btn` variant is `ButtonFace` with `ButtonText` text, `background-image: none` (the hover/press overlay is a gradient and is dropped anyway) and `forced-color-adjust: auto`. The role is shown by the border, not a fill: primary 3 px solid, secondary 2 px solid, destructive 2 px dashed, disabled `GrayText`. The old `Highlight`/`HighlightText` fill is removed (it rendered a solid white block over the label in Chromium emulation). Decorative shapes drawn with `background` (typing dots, sheet grabber, divider lines, badge shapes) use `CanvasText`, otherwise forced colors repaints them as `Canvas` and they vanish. Not verified in a browser (no shell in this session); Iris and Tess to re-test.

### Known weak spots (be honest)
- Glass ratios use the same tint-over-extreme-backdrop model as `glass.spec.mjs`. Blur and `saturate(160%)` act on the backdrop before the tint is applied, but I did not test the filter's effect in a browser; the margins above (smallest: dark active tab 4.9) are the cushion. Re-test in a browser.
- Dark active-tab label (accent on pill over glass) is the tightest pair at 4.9:1. At 0.80 glass opacity it failed (3.8:1) in my working, so do not lower `--material-bg` opacity in dark.
- Model badge dots are decorative (the name is written out); I did not claim a 3:1 ratio for them.
- Disabled buttons are exempt from contrast but stay legible (muted on sunken, 7.7 and 8.6).

## 6. Motion spec

| Element | Motion | Duration | Reduced motion |
|---|---|---|---|
| Button, tab press | scale 0.97 / 0.96, overlay shade | 160 ms ease-out | none |
| Toast in | fade + rise 12 px | 220 ms ease-out | fade |
| Sheet in | fade + rise 24 px, scrim fades | 320 ms ease-out | fade |
| Typing indicator | 3 dots pulse opacity, 1.2 s loop (under 1 Hz) | loop | static dots |
| Spinner | rotate, 900 ms loop | loop | dotted static ring (keep a text label) |

Blur is never animated. Exit animations are not specified (instant) in wave 1.

## 7. Themes and tokens at a glance
- Light and dark follow `prefers-color-scheme` (no manual toggle in wave 1; an `html[data-theme]` override can be added if Wren wants a setting).
- Spacing 4 px scale (`--space-1..16`), radii 8/12/16/24/28/pill, targets 44 px, focus ring 3 px (4 px more-contrast) with 2 px offset.
- Type: large title 32 to 44 px, title1 28 to 36, title2 22 to 26, title3 20, body 17, callout 16, footnote 13, caption 12, code 13 mono; floor 11 px (`--text-min`). All in `rem`, so browser text size scales them; layouts stack and wrap rather than truncate.

## 8. Review needed
Accessibility-specialist (contrast re-check, focus order, dialog, forced colors) and performance-engineer (backdrop-filter cost on mid-range Android, `data-glass="off"` strategy) per team rules.
