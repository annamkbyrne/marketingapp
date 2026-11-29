# ARIA live regions (MDN) and automated testing (Playwright + axe)

Sources (read 2026-11-29):
- https://developer.mozilla.org/en-US/docs/Web/Accessibility/ARIA/Guides/Live_regions
- https://playwright.dev/docs/accessibility-testing

## Live regions
- `aria-live` takes `off`, `polite` or `assertive`. "Normally, only `aria-live="polite"` is used."
- `assertive` "should only be used for time-sensitive/critical notifications … it can be extremely annoying and disruptive and should only be used sparingly."
- **"Establish the live region before updating its content.** Start with an empty live region … The most reliable way to ensure that live regions are registered is to include them in the initial markup."
- "Live regions are typically announced as plain text, so links, buttons, and other semantics in the updated content may not be conveyed."
- `role="status"` is an implicit polite live region; "add a redundant `aria-live="polite"`" for compatibility. `role="alert"`: "adding both aria-live and role="alert" causes double speaking issues in VoiceOver on iOS," so don't add both.
- `aria-atomic="true"` makes the reader announce the whole region, not just the changed part.

## Streaming chat pattern (our rule)
- The streaming reply text is **not** a live region, because it would announce every token.
- One empty `<p role="status" aria-live="polite" aria-atomic="true">` sits in the initial markup. Set it to "Agent is replying…" at the start and "Reply complete" at the end.
- Errors go in a separate `role="alert"` element (no `aria-live` attribute).

## Automated checks
```ts
const results = await new AxeBuilder({ page }).withTags(['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa']).analyze();
expect(results.violations).toEqual([]);
```
"Automated testing cannot detect all types of WCAG violations." Always pair it with keyboard and screen reader passes.
