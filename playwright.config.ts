// Playwright config (owner: qa-engineer / Tess). Run: npx playwright test --trace off
//
// Browsers: only Chromium is installed (in /opt/pw-browsers). Never run `playwright install`.
// NOTE on the "iphone-13" project: it uses the iPhone 13 device descriptor (viewport, touch, DPR, user agent)
// but defaultBrowserType is forced to "chromium". It is NOT WebKit/Safari. It checks the phone layout and the
// iPhone-sized viewport only. Real Safari behaviour is covered by the manual device checklist in docs/05.
//
// Stack: `npm run dev:local` builds the site, starts the mock Claude/GitHub/Supabase on :9999 and the local
// Netlify stand-in on :8888 (see docs/guides/local-development.md). The host must be "localhost", not
// 127.0.0.1: the mock Supabase URL is http://localhost:8888/supabase and the CSP allows connect-src 'self' only.
import { defineConfig, devices } from "@playwright/test";

process.env.PLAYWRIGHT_BROWSERS_PATH ??= "/opt/pw-browsers";

const PORT = Number(process.env.PORT || 8888);
const BASE = `http://localhost:${PORT}`;

export default defineConfig({
  testDir: "tests/e2e",
  // One worker: the mock GitHub/Blobs state is shared, and the console tests count commits.
  workers: 1,
  fullyParallel: false,
  forbidOnly: !!process.env.CI,
  retries: 0,
  reporter: "list",
  timeout: 30_000,
  expect: { timeout: 7_000 },
  use: {
    baseURL: BASE,
    trace: "off",
    screenshot: "off",
    video: "off",
  },
  projects: [
    { name: "pixel-7", use: { ...devices["Pixel 7"] } },
    // Chromium standing in for Safari: see the note at the top of this file.
    { name: "iphone-13", use: { ...devices["iPhone 13"], defaultBrowserType: "chromium" } },
    { name: "desktop", use: { ...devices["Desktop Chrome"] } },
  ],
  webServer: {
    command: "npm run dev:local",
    url: `${BASE}/`,
    reuseExistingServer: !process.env.CI,
    timeout: 240_000, // includes the site build
    stdout: "ignore",
    stderr: "pipe",
  },
});
