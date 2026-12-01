# The Solo Journal: visual spec (editorial magazine)

Owner: Sable (ui-designer-apple-liquid-glass). Files: `src/styles/tokens.css`, `src/styles/components.css`.
Layout and page order: Wren, `docs/design/sitemap-and-navigation.md` ("Editorial layout spec (wave 4)"). This file is the class contract and the look.

## 0. What changed and why

**Owner request, 2026-12-01:** a full rebrand from the Apple Liquid Glass look to an editorial magazine style, taken from a reference screenshot of a women's career-media site. We reproduce the **style only**: no name, logo, imagery, wording or exact layout from that site. The app keeps the name "The Solo Journal" and its journal-under-sun icon.

| Before (glass) | Now (editorial) |
|---|---|
| System font stack, bold titles | Fraunces Variable (display serif, thin and large, italic emphasis word) for headings; Inter Variable for body and UI |
| Cool grey page, navy accent | Warm off-white page, near-black ink, indigo link accent; two gradient washes (warm, cool) behind heroes and bands |
| Glass tab bar, toasts, sheets | Tab bar is a black floating pill with a chartreuse current tab; toasts and sheets are solid with an ink edge. Glass survives only as an optional frosted tint on the sticky header, with a solid fallback |
| Boxed shadowed cards, 16 px radius | Magazine cards: black top rule, image or gradient tile, caps kicker, serif title, sans excerpt; no box, no shadow, square corners |
| Navy pill primary button | Solid black button with white text, 4 px corners; secondary is a thin black outline; links underlined |
| Light footer | Bold black footer with white text, running to the bottom edge |
| Dark theme: charcoal glass | Dark theme kept: deep ink background, muted washes, light serif text |

Every token name from the glass system is kept (console.css and the pages use them), mapped to new values. New tokens are listed in section 7.

Original work: the style is inspired by editorial career media; nothing is copied.

## 1. Principles

1. **Type does the work.** One serif display moment per screen (hero title or band statement), one italic emphasis word. Thin weight (300) is used only at 34 px and up on near-black or near-white text, so it stays legible; everything smaller is weight 400. (Apple's "avoid light weights" note is about body text; this is display type.)
2. **Washes are light and quiet.** Text on a wash is near-black (light theme) or near-white (dark). The washes are static: no animation, no parallax.
3. **Never colour alone.** Current tab = chartreuse pill + bold + `aria-current`. Current nav link = thick underline. Selected tag = black fill + check mark + bold. Diff = `+`/`−` and hidden words. Errors = icon + words + border.
4. **Always a fallback.** Reduced transparency, increased contrast, slow display, no `backdrop-filter`, `data-glass="off"`: header tint becomes solid; under increased contrast the washes go flat and every band and tag gets a visible border.
5. Body 17 px, minimum 11 px, controls at least 44 px, rem sizing so browser text size scales everything.

## 2. Setup for Remy

```html
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="theme-color" media="(prefers-color-scheme: light)" content="#fffdf9">
<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0f0e13">
```
Fonts (self-hosted via `@fontsource-variable`): the CSS expects the family names **"Fraunces Variable"** and **"Inter Variable"**. Import Fraunces in both roman and **italic** (the italic file, so `em` is a true italic, not a slanted fake). I did not inspect the package files (no shell this session): confirm the exact import paths and that the italic file registers the same family name. Fallbacks are Georgia/serif and the system sans, so a failed font load still reads well. Use `font-display: swap`.

Import `tokens.css` then `components.css`. Page shell: `a.skip-link`, `header.site-header`, `main#main.app-main`, `footer.footer--ink`, `nav.tabbar`, `div.toast-region`.

Cascade notes: `.app-main` no longer has bottom padding for the tab bar. The **footer** carries the clearance (`padding-bottom: tab bar total + offset + 16 px`) so the black reaches the bottom edge. If a page has no footer, add the clearance yourself. When `main`'s last child is a `.section-band`, the footer's top margin is removed automatically (`:has`), so the band sits flush on the black.

Widths: `.container` is the 42 rem reading column; use `.container--wide` (72 rem) for grids, and `.hero__inner` / `.section-band__inner` for full-bleed bands (they centre their own content). Put `.hero` and `.section-band` **outside** any `.container`.

## 3. Components and markup

### Hero (warm or cool, optional flip, optional compact)
```html
<section class="hero hero--warm" aria-labelledby="hero-title">
  <div class="hero__inner">
    <p class="hero__kicker">The Solo Journal</p>
    <h1 class="hero__title" id="hero-title">Build a business that <em>pays</em> you well</h1>
    <p class="hero__lede">Resources and tools to help you create a profitable business</p>
    <div class="hero__actions">
      <a class="btn btn--primary" href="/library/">Browse the library</a>
      <a class="btn btn--secondary" href="/how-it-works/">How it works</a>
    </div>
  </div>
</section>
<!-- Inner page: class="hero hero--cool hero--compact"; mirrored gradient: add hero--flip -->
```
`.hero--warm`: pink, peach, butter. `.hero--cool`: lavender, periwinkle. `.hero--flip` mirrors the direction (120deg to 300deg). The title is capped at 14ch (20ch compact), thin 300, about 44 to 84 px (34 to 56 px compact); words wrap anywhere if they must (200% text). Iris S3: the clamp minimums are now 2.25 rem (`--text-display-1`) and 1.75 rem (`--text-display-2`), so at 200% text on 320 px the h1 is 72 px and "business" fits the 288 px column; at 100% nothing changes. No fixed heights anywhere, so bands grow with text.

### Section band and statement
```html
<section class="section-band section-band--cool section-band--flip" aria-labelledby="t">
  <div class="section-band__inner">
    <h2 class="kicker" id="t">Trainings</h2>
    <p class="section-band__statement">I want you to finish every page knowing your <em>next step</em>.</p>
    <ul class="card-grid"> ... </ul>
    <div class="section-band__actions"><a class="btn btn--primary" href="/library/?type=training">See all trainings</a></div>
  </div>
</section>
```
"Second gradient direction": use the other family (`--warm` vs `--cool`) for neighbouring bands and `--flip` to mirror the angle; both work together.

### Kicker, section title, section head, tag
```html
<div class="section-head"><h2 class="section-title">Free <em>downloads</em></h2><a href="/library/?type=resource">See all downloads</a></div>
<span class="tag">New</span>
<a class="tag" href="#step-3">Step 3</a>                       <!-- link tag: 44 px high, wraps -->
<fieldset class="chips"><legend class="label">Type</legend>      <!-- radio tag; .chips layout is page-scoped -->
  <label class="tag"><input class="visually-hidden" type="radio" name="type" value="all" checked><span>All</span></label>
  <label class="tag"><input class="visually-hidden" type="radio" name="type" value="blog"><span>Blog</span></label>
</fieldset>
```
`.tag`: chartreuse `#d9f26b`, black text, caps, tracked, pill. Selected radio tag (`.tag:has(input:checked)`): black fill, white text, check mark, bold. Focus: 3 px ring from `.tag:has(input:focus-visible)`. The radio input stays focusable and in the accessibility tree (`.visually-hidden`). Where `:has` is unsupported the radio still works and shows the native focus state of the hidden input only through the label; this is accepted (`:has` is in all current evergreen browsers). Forced colors: border and text, selected gets a 3 px `Highlight` border and keeps its check and bold.

Kicker: `<p class="kicker">` or `.card__kicker` / `.hero__kicker`. Write sentence case; CSS makes it caps.

### Card grid and cards
```html
<ul class="card-grid">
  <li><article class="card card--article">
    <div class="card__media card__media--warm" aria-hidden="true"></div>   <!-- or <img class="card__media" alt="..." width height loading="lazy"> -->
    <div class="card__body">
      <p class="card__kicker">Article</p>
      <h3 class="card__title"><a class="card__link" href="/library/price-your-offer/">Price your first offer</a></h3>
      <p class="card__summary">You leave with a price and a one-line justification.</p>
      <p class="card__meta">7 min · Start</p>
    </div>
  </article></li>
</ul>
```
Grid: one column, two from 37.5 rem (600 px), three from 60 rem (960 px). The breakpoints are in rem, so at 200% text a phone stays at one column. Text-only cards (no `.card__media`) are fine: the black top rule is their edge. Alternate `card__media--warm` and `--cool` for variety. The whole card is one link (one tab stop); the ring is drawn on the card. Hover underlines the title.

`.card` (boxed, white, hairline) is still used for tiles and agent cards. `.panel` is the form/download panel. **Outcome box:**
```html
<aside class="panel panel--outcome" aria-labelledby="o"><p class="kicker" id="o">You'll leave with</p><p class="panel__lede">A price and a one-line justification.</p></aside>
```

### Buttons and links
```html
<button class="btn btn--primary" type="button">Approve and publish</button>        <!-- black, white text -->
<button class="btn btn--secondary" type="button">How it works</button>              <!-- thin black outline -->
<button class="btn btn--destructive" type="button">Reject</button>
```
Corners 4 px. Disabled: sunken fill, muted text. Links are underlined (accent indigo in text, ink in nav and footer). In dark mode the primary button inverts to light ink with dark text.

### Header
Same markup as before. Brand is the display serif (1.5 rem). Nav links are small caps, tracked, no pill; the current page has a 2 px underline (3 px in increased contrast). The header is sticky with an optional 88% tint and `blur(12px)`; fallbacks make it the solid page colour. Short viewports (max-height 40 rem): static header, 16 px scroll padding (unchanged rule).

### Footer
```html
<footer class="footer--ink">
  <div class="footer__inner">
    <div><a class="footer__brand" href="/">The Solo Journal</a><p class="footer__tagline">Resources and tools to help you create a profitable business</p></div>
    <nav aria-label="Footer"><div class="footer__cols">
      <div><p class="footer__label" id="f-read">Read</p><ul class="footer__list" aria-labelledby="f-read"><li><a href="/library/">Library</a></li> ...</ul></div>
      <div><p class="footer__label" id="f-app">The app</p><ul class="footer__list" aria-labelledby="f-app"> ... </ul></div>
    </div></nav>
    <div class="footer__row"><button class="btn btn--secondary" id="install-button" hidden>Install the app</button><a href="#">How to install</a></div>
    <p class="footer__small">Made with Claude agents. Open source. <a href="https://github.com/annamkbyrne/marketingapp">The code on GitHub</a></p>
  </div>
</footer>
```
`footer.site-footer` with `.site-footer__inner` / `.site-footer__nav` still works (same black look). Black `#0b0b0d` in light theme, `#000` in dark theme with a 28% white top line. White text, white underlined links, current link bold with a 3 px underline. **Focus ring on the footer: `#9db4ff` (3 px, 2 px offset), 9.7:1 on `#0b0b0d`.** The secondary button inside is a white outline with white text. Bottom padding = tab bar clearance, so black runs to the edge and the last link is never covered (WCAG 2.4.11). Two link columns from 20 rem of viewport (640 px at 200% text, so a phone goes to one column); from 48 rem the brand block and columns sit side by side.

### Tab bar
Same markup. Floating black pill (`#0b0b0d`, hairline white border in dark), inactive labels `#d0d0d6`, current tab chartreuse with black bold text. Focus ring `#9db4ff`. Wren's desktop layout has no tab bar from 768 px: add `tabbar--mobile-only` to `nav.tabbar`; from 48 rem it hides and the clearance tokens drop to 0 (footer and scroll padding follow). Then give desktop its six header links (hide the extras on phones with `.show-wide`). Without that class the bar shows at every width, as before. 200% text rules: `minmax(0, 1fr)` columns and the 19 rem narrow margins as before. **New (Iris S2):** under `(max-width: 19rem)` (304 px at 100% text, 380 px at 125%, 456 px at 150%, 608 px at 200%) the bar is a 2 x 2 grid, `.tabbar__label` uses `overflow-wrap: normal` (labels wrap between words, never "Resou/rces"), rows are at least 44 px, the bar corners are 8 px, and `--tabbar-h` is raised in `tokens.css` so `--tabbar-total` and `--tabbar-clearance` cover both rows. 19 rem, not 24 rem: 24 rem is 384 px at 100% and would force a normal 360 or 375 px phone into two rows. 19 rem is below every phone at 100%, so only enlarged text triggers it. Limit: if text is enlarged to about 250% or more the longest label can overflow its cell sideways instead of breaking.

### Prose (reading)
`<div class="prose">` in `.container`: 65 ch measure, 17 px Inter, line height 1.7, serif headings (h2 40 px above, h3 32 px), underlined accent links, blockquotes in italic serif with a 3 px ink rule, code and pre as before. Never on a gradient.

### Forms, badges, toasts, sheet, chat, diff, banners, chips
Same class names and markup as the previous spec. Look changes only: 4 px input corners, input border `#767676` light / `#8a8794` dark (at least 3:1), toasts and sheets are solid surface with a 1 px ink edge and a small shadow, chat and diff keep dense sans and mono type (no serif). `.chip` still exists; `.tag` radios replace it on the Library page.

### Card focus ring and update toast (Iris B1, item 4)
`.card--article` no longer has `overflow: hidden`, so the 3 px ring drawn by `.card__link:focus-visible::after` shows (2.4.7). Radius is 0 and nothing inside needs clipping.
While `#update-toast` is visible, `html:has(#update-toast:not([hidden]))` adds `--toast-clearance` (8 rem: 128 px at 100%, 256 px at 200%) to `scroll-padding-bottom`, and to the footer's bottom padding so the last footer link can scroll clear of the toast. When Remy moves the iOS hint into normal flow it needs no clearance. Other fixed bottom UI (the sticky chat compose bar) is not adjusted for the toast; the toast is short-lived and the compose bar is static on short screens.

### Kept accessibility rules (unchanged in behaviour)
Focus ring 3 px (4 px increased contrast), 2 px offset, never removed. 44 px targets. `--header-scroll-pad` 6 rem and `scroll-padding` for header and tab bar. `@media (max-height: 40rem)`: header, compose bar static, scroll padding 16 px. 200% text: header wraps, tab bar `minmax(0, 1fr)` with wrapping labels, rem chrome heights. `:not(pre) > code { overflow-wrap: anywhere }`. **New: `overflow-wrap: anywhere` on h1 to h3** (Iris's open minor). Forced colors: system colours, visible borders; buttons ButtonFace with border weight roles; bands and hero get a CanvasText edge; tags border and text; decorative shapes use CanvasText.

Not verified in a browser (no shell in this session): fonts, `:has` rules, wrap behaviour at 200% text and 320 px. Iris and Tess to re-test.

## 4. Icon and artwork spec (Pip renders the PNGs)

Unchanged. Original mark: an open journal with a single gold sun above it. Background gradient `#2a4d7c` to `#1f3a5f` (160 degrees), pages `#f7f7f5`, sun `#d9a441`, spine `#1f3a5f`. The icon keeps its navy ground; it sits well against the warm off-white page and the black footer, so it is not redrawn. If the owner later wants the icon in the new palette (ink `#111` ground, chartreuse sun), that is a separate task for Pip.

| Asset | Size | Notes |
|---|---|---|
| `icon-192.png` / `icon-512.png` | 192 / 512 | purpose `any`, mark scale 1.2 |
| `icon-maskable-512.png` | 512 | purpose `maskable`, full bleed, mark scale 1.0 (inside the 0.4 x 512 circle) |
| `apple-touch-icon` | 180 | opaque, full bleed |

Splash and theme: `background_color` `#fffdf9`, `theme_color` `#fffdf9` (matches the header and page); dark variant via the media meta tags: `#0f0e13`. iOS splash, if generated: `#fffdf9` or `#0f0e13` with the mark centred at 25% of the short side.

UI icons: inline SVG, `fill="currentColor"`, `aria-hidden="true"` when decorative. Icon-only buttons carry `aria-label`.

## 5. Contrast table (WCAG 2.2 relative luminance)

Method: computed by hand from the sRGB formula, rounded to two decimals; **not run through a tool** (no shell this session). Iris or Tess to re-verify, for example with axe plus a contrast script like `glass.spec.mjs`. Text pairs are held to 4.5:1, non-text to 3:1.

Luminance used. Light: bg `#fffdf9` 0.984, surface 1.000, sunken `#f4f1ea` 0.881, text `#111` 0.0056, muted `#4a4640` 0.062, accent `#2b2a7a` 0.036, danger `#a1261b` 0.090. Dark: bg `#0f0e13` 0.0046, surface `#17161d` 0.0084, sunken `#201f28` 0.0144, text `#f4f1ea` 0.881, muted `#c2bfc8` 0.529, accent `#b8b4ff` 0.501, danger `#ff8a80` 0.410.

### Solid surfaces

| Text on background | Light | Dark |
|---|---|---|
| text on bg | 18.6 | 17.0 |
| text on surface | 18.9 | 15.9 |
| text on sunken | 16.7 | 14.5 |
| muted on bg | 9.2 | 10.6 |
| muted on surface | 9.4 | 9.9 |
| muted on sunken | 8.3 | 9.0 |
| accent on bg | 12.0 | 10.1 |
| accent on surface | 12.2 | 9.4 |
| accent on sunken | 10.9 | 8.6 |
| danger on bg / surface / sunken | 7.4 / 7.5 / 6.6 | 8.4 / 7.9 / 7.1 |
| on-ink on ink (primary button) | 18.9 (`#fff` on `#111`) | 17.0 (`#0f0e13` on `#f4f1ea`) |
| on-accent on accent (user bubble) | 12.2 | 10.1 |
| on-tag on tag (`#111` on `#d9f26b`, tag and current tab) | 15.2 | 15.2 |
| footer text `#fff` on footer bg | 19.7 (`#0b0b0d`) | 21.0 (`#000`) |
| footer muted `#d0d0d6` on footer bg | 12.8 | 13.7 |
| tab bar inactive label `#d0d0d6` on `#0b0b0d` | 12.8 | 13.7 on `#000` |

Non-text (3:1): border-strong on surface / bg / sunken 4.5 / 4.5 / 4.0 (`#767676`) light; 5.1 / 5.5 / 4.6 (`#8a8794`) dark. Focus ring `#0a5bd3` on bg 5.8; `#8ab4ff` on dark bg about 9; footer and tab bar ring `#9db4ff` on black 9.7.

### Bands: text over each wash (lightest and darkest stop)

Washes (light theme): warm pink `#ffcfe0` (0.713, darkest), peach `#ffdcc2` (0.764), butter `#fff1b8` (0.876, lightest); cool lavender `#e3d9ff` (0.732, lightest), periwinkle `#c9d3ff` (0.662, darkest). Mid-gradient colours lie between their neighbouring stops, so these bound every pixel. Mirrored (`--flip`) bands use the same stops.

| Light theme | text `#111` | muted `#4a4640` | accent link `#2b2a7a` |
|---|---|---|---|
| Warm, darkest (pink) | 13.7 | 6.8 | 8.9 |
| Warm, lightest (butter) | 16.7 | 8.3 | 10.8 |
| Cool, lightest (lavender) | 14.1 | 7.0 | 9.1 |
| Cool, darkest (periwinkle) | 12.8 | 6.4 | 8.3 |

Dark theme washes: warm pink `#4a2a3a` (0.034, darkest), peach `#4a3328` (0.040), butter `#4a4220` (0.055, lightest); cool lavender `#2f2a52` (0.029, darkest), periwinkle `#26305a` (0.033, lightest).

| Dark theme | text `#f4f1ea` | muted `#c2bfc8` | accent link `#b8b4ff` |
|---|---|---|---|
| Warm, darkest (pink) | 11.1 | 6.9 | 6.5 |
| Warm, lightest (butter) | 8.9 | 5.5 | 5.3 |
| Cool, darkest (lavender) | 11.8 | 7.3 | 7.0 |
| Cool, lightest (periwinkle) | 11.3 | 7.0 | 6.7 |

Increased contrast (washes become flat sunken fills, text goes to `#000` / `#fff`, muted `#333` / `#e6e6e6`, bands get a 2 px ink border):

| Mode | text | muted |
|---|---|---|
| Light more, on sunken `#f4f1ea` | 18.6 (`#000`) | 11.2 (`#333`) |
| Dark more, on sunken `#201f28` | 16.3 (`#fff`) | 13.1 (`#e6e6e6`) |

Focus ring on washes (3:1 needed): light `#0a5bd3` on pink 4.4, on periwinkle 4.1 (worst); dark `#8ab4ff` is well above 3 on every dark wash.

### Other
Accent on accent-tint (avatar) about 9.9 light, 7.5 dark. Diff, warn banner and badge pairs are unchanged from the previous spec (colours kept): diff add/remove signs 6.1 to 9.5, code text 12.8 to 15.9.

### Known weak spots (be honest)
- All ratios are hand-computed; none tested in a browser.
- Header tint: worst case is the 88% page colour over pure black or white behind it, still about 14:1 (light) and 12:1 (dark) for text; the tint is optional and goes solid under the fallbacks.
- The thin 300-weight display serif has fine hairlines; ratios are high (13:1 or better on the lightest/darkest washes) but real-phone legibility at 44 px should be eyeballed by Iris.
- Chartreuse tag and tab fills are not relied on for the text contrast of other elements; the label always carries its own black text (15.2:1).
- At 200% text on 320 px the hero title is 72 px ("business" fits, measured by Iris). `--text-display-2` is about 58 px there: "downloads" (about 4.3 em wide by my estimate, about 250 of 288 px) should fit; "documentation" (about 6 em, about 350 px) still breaks mid-word under `overflow-wrap: anywhere`, accepted over sideways scroll. Widths are estimates, not measured.

## 6. Motion spec

| Element | Motion | Duration | Reduced motion |
|---|---|---|---|
| Button, tab press | scale 0.97 / 0.96 | 160 ms ease-out | none |
| Toast in | fade + rise 12 px | 220 ms ease-out | fade |
| Sheet in | fade + rise 24 px, scrim fades | 320 ms ease-out | fade |
| Typing indicator | 3 dots pulse opacity, 1.2 s loop | loop | static dots |
| Spinner | rotate, 900 ms loop | loop | dotted static ring |
| Washes, hero, bands | none (static) | n/a | n/a |

Blur is never animated. Exit animations are not specified (instant).

## 7. Tokens at a glance

- Theme: light and dark follow `prefers-color-scheme` (no manual toggle).
- Colour: `--color-bg #fffdf9`, `surface #fff`, `surface-sunken #f4f1ea`, `text #111`, `text-muted #4a4640`, `accent #2b2a7a`. Dark: `#0f0e13`, `#17161d`, `#201f28`, `#f4f1ea`, `#c2bfc8`, `#b8b4ff`.
- New colour tokens: `--color-ink`, `--color-on-ink`, `--color-btn-hover-overlay`, `--color-tag-bg` (`#d9f26b`), `--color-on-tag`, `--color-footer-bg`, `--color-on-footer`, `--color-footer-muted`, `--color-footer-line`, `--color-focus-on-ink`.
- Washes: `--wash-pink/peach/butter/lavender/periwinkle`; `--gradient-warm`, `--gradient-cool`, `--gradient-warm-flip`, `--gradient-cool-flip`.
- Type: `--font-display` (Fraunces Variable, Georgia, serif), `--font-body` (Inter Variable, system sans), `--font-mono`. Scale: display-1 44 to 84 px, display-2 34 to 56, title1 32 to 44, title2 24 to 30, title3 20 to 24, body 17, callout 16, footnote 13, caption 12, min 11. `--tracking-kicker` 0.12em, `--weight-light` 300.
- Space: 4 px scale to 96 px (`--space-20`, `--space-24` added). Radii: 2, 4, `--radius-btn` 4, card 0, 8, sheet 12, pill. Shadows minimal: `--shadow-card: none`, `--shadow-pop`, `--shadow-sheet`.
- Tab bar tokens: `--tabbar-bg/fg/border/active-bg/active-fg/hover`; layout tokens `--tabbar-*`, `--header-h`, `--header-scroll-pad` unchanged.
- Material tokens (`--material-*`) remain only for the optional header tint, all solid under the fallbacks.
- Measure: `--measure` 42 rem, `--measure-wide` 72 rem (was 64).

## 8. Review needed
Accessibility-specialist (contrast re-check on the washes, 300-weight display type, `:has` tag focus, footer focus ring, forced colours, 200% text on hero and bands) and performance-engineer (two self-hosted variable fonts, Fraunces roman + italic: subset to Latin and use `font-display: swap`; header blur is the only backdrop filter left).
