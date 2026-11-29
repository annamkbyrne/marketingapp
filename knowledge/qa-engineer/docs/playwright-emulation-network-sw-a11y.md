# Playwright reference: emulation, network mocking, service workers, accessibility

Sources (read 2026-11-29):
- https://playwright.dev/docs/emulation
- https://playwright.dev/docs/network
- https://playwright.dev/docs/service-workers
- https://playwright.dev/docs/accessibility-testing

## Devices and emulation
```ts
import { defineConfig, devices } from '@playwright/test';
export default defineConfig({
  projects: [
    { name: 'chromium', use: { ...devices['Desktop Chrome'] } },
    { name: 'Mobile Safari', use: { ...devices['iPhone 13'] } },
  ],
});
```
- The device registry sets "user agent, screen size, viewport and if it has touch enabled".
- Set `viewport` or `isMobile` **after** spreading `devices[...]`, because devices also define them.
- Offline: `use: { offline: true }` or `browser.newContext({ offline: true })`. You can also switch it mid-test with `context.setOffline(true)`.
- Media features: `colorScheme: 'dark'`, `reducedMotion: 'reduce'`, `forcedColors: 'active'`, `contrast: 'more'`. For one page, use `page.emulateMedia({...})`.
- `locale`, `timezoneId`, and `permissions: ['notifications']` (or `context.grantPermissions`).

## Network mocking
```ts
await page.route('**/api/fetch_data', route => route.fulfill({ status: 200, body: testData }));
await page.route('**/*.{png,jpg,jpeg}', route => route.abort());
await page.route('**/*', route => route.continue({ method: 'POST' }));
```
- Glob patterns: `*` matches any characters except `/`. `**` matches any characters including `/`. `{a,b}` gives options.
- **"If … it appears network events are missing, disable Service Workers by setting serviceWorkers to 'block'."**

## Service workers
- **"Service workers are only supported on Chromium-based browsers"** in Playwright. Run SW and offline tests in the Chromium project.
- Wait for activation:
```ts
const swPromise = context.waitForEvent('serviceworker');
await page.goto('/');
await swPromise;
// or in the page:
await page.evaluate(async () => {
  const reg = await navigator.serviceWorker.getRegistration();
  if (reg?.active?.state === 'activated') return;
  await new Promise(r => navigator.serviceWorker.addEventListener('controllerchange', r));
});
```
- Requests made by the SW are reported on the **BrowserContext**: `context.route()` sees them, and `request.serviceWorker()` is set. `response.fromServiceWorker()` is `true` when the SW's fetch handler answered.
- Block SWs for API-mocking tests: `use: { serviceWorkers: 'block' }`.

## Accessibility (axe)
```ts
import AxeBuilder from '@axe-core/playwright';
const results = await new AxeBuilder({ page })
  .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa'])
  .analyze();
expect(results.violations).toEqual([]);
```
- **"Automated testing cannot detect all types of WCAG violations."** Pair it with manual passes. Add the `wcag22aa` tag for the WCAG 2.2 rules axe supports.

## Project rules (from docs/05)
- Never call the real Claude API: mock `/api/agent-chat` with `route.fulfill` and a recorded SSE body (`contentType: 'text/event-stream'`).
- Run with `--trace off` unless you are debugging.
