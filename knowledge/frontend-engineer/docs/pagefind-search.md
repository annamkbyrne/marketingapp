# Pagefind search

Source: https://pagefind.app/docs/ (read 2026-11-29)

- "Pagefind runs after your static generator, and outputs a static search bundle to your generated site." There's no server: "Pagefind itself does not have any server component."
- Index the built site: `npx -y pagefind --site dist`. The `--serve` flag is only for previewing locally.
- The bundle goes to `/pagefind/` inside the site, created at index time.
- Current prebuilt UI (component version):
```html
<link href="/pagefind/pagefind-component-ui.css" rel="stylesheet">
<script src="/pagefind/pagefind-component-ui.js" type="module"></script>
<pagefind-modal-trigger></pagefind-modal-trigger>
<pagefind-modal></pagefind-modal>
```
- "For optimal performance, ensure the `lang` attribute is set on your html element."
- Run it on every build: `"build": "astro build && pagefind --site dist"`.

## Our use
- The UI loads only on `/search/`, to keep JS off reading pages.
- Members-only pages are indexed, but the search page itself sits behind the member gate. Public visitors only see public results if you build a separate public index. Decide this with software-architect before launch.
- The index is static, so the service worker can cache it for offline search. Use stale-while-revalidate for `/pagefind/*`.
