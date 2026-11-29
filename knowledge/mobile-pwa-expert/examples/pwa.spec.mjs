// Proves the PWA demo is installable (Chromium's own check), works offline, never caches /api/,
// shows the custom Install button on beforeinstallprompt, and shows the iOS hint on iPhone.
import { test, expect } from "@playwright/test";

const DEMO = "/mobile-pwa-expert/examples/pwa-demo/";

// Wait until the worker is activated. The first visit is not controlled (sw.js doesn't call
// clients.claim(), on purpose), so tests reload once after this to be served by the worker.
async function swReady(page) {
  const state = await page.evaluate(async () => {
    const sw = (await navigator.serviceWorker.ready).active; // resolves while still "activating"
    if (sw.state !== "activated") await new Promise((r) => sw.addEventListener("statechange", () => sw.state === "activated" && r()));
    return sw.state;
  });
  expect(state).toBe("activated");
}

test("manifest meets Chromium's install criteria (no installability errors)", async ({ page }) => {
  await page.goto(DEMO);
  const cdp = await page.context().newCDPSession(page);
  // Poll: Chromium evaluates installability after the manifest and icons load.
  await expect.poll(async () => (await cdp.send("Page.getInstallabilityErrors")).installabilityErrors.map((e) => e.errorId),
    { timeout: 10_000 }).toEqual([]);
  const { url, errors, data } = await cdp.send("Page.getAppManifest");
  expect(url).toContain("manifest.webmanifest");
  expect(errors).toEqual([]);
  const m = JSON.parse(data);
  expect(m.display).toBe("standalone");
  expect(m.icons.map((i) => i.sizes)).toEqual(expect.arrayContaining(["192x192", "512x512"]));
});

test("after one online visit, the app shell loads offline and unknown pages show the offline page", async ({ page, context }) => {
  await page.goto(DEMO);
  await swReady(page);
  await page.reload(); // now controlled by the service worker
  await context.setOffline(true);
  await page.reload();
  await expect(page.getByRole("heading", { level: 1, name: "The Solo Journal" })).toBeVisible();
  await page.goto(DEMO + "never-visited.html");
  await expect(page.getByRole("heading", { level: 1, name: "You're offline" })).toBeVisible();
  await context.setOffline(false);
});

test("API responses are never stored in Cache Storage", async ({ page }) => {
  await page.goto(DEMO);
  await swReady(page);
  await page.reload();
  await page.evaluate(() => fetch("api/agent-chat").catch(() => {}));
  const cachedUrls = await page.evaluate(async () => {
    const out = [];
    for (const name of await caches.keys()) for (const r of await (await caches.open(name)).keys()) out.push(r.url);
    return out;
  });
  expect(cachedUrls.length).toBeGreaterThan(0);
  expect(cachedUrls.some((u) => u.includes("/api/"))).toBe(false);
});

test("custom Install button appears on beforeinstallprompt and calls prompt()", async ({ page }) => {
  await page.goto(DEMO);
  const button = page.getByRole("button", { name: "Install the app" });
  await expect(button).toBeHidden();
  await page.evaluate(() => {
    const e = new Event("beforeinstallprompt", { cancelable: true });
    e.prompt = async () => ({ outcome: "accepted", platform: "web" }); // stand-in for the browser's prompt
    window.dispatchEvent(e);
  });
  await expect(button).toBeVisible();
  await button.click();
  await expect(page.locator("body")).toHaveAttribute("data-install-outcome", "accepted");
  await expect(button).toBeHidden();
});

test("iPhone in Safari (not standalone) sees Add to Home Screen instructions", async ({ browser }) => {
  const ctx = await browser.newContext({
    userAgent: "Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1",
    viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true,
  });
  const page = await ctx.newPage();
  await page.goto(DEMO);
  await expect(page.getByText("tap Share, then Add to Home Screen")).toBeVisible();
  await ctx.close();
});
