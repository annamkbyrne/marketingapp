// Runs the browser examples in knowledge/*/examples/*.spec.mjs against the tiny static server.
import { defineConfig, devices } from "@playwright/test";

export default defineConfig({
  testDir: ".",
  testMatch: "*/examples/*.spec.mjs",
  reporter: "list",
  use: { baseURL: "http://127.0.0.1:4173", trace: "off" },
  webServer: { command: "node tools/serve.mjs", url: "http://127.0.0.1:4173/README.md", reuseExistingServer: true },
  projects: [
    // Service workers in Playwright are Chromium-only (playwright.dev/docs/service-workers).
    { name: "mobile-chromium", use: { ...devices["Pixel 7"] } },
  ],
});
