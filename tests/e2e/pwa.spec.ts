// PWA tests (Chromium): installability, service worker, offline, and what must never be cached.
import { test, expect, type Page } from "@playwright/test";
import { openChatWith, proposeInChat, resetMock, signInAsOwner } from "./helpers";

/** Wait until a service worker is active AND controls this page (clients.claim runs on activate). */
async function waitForControlledPage(page: Page) {
  await page.evaluate(() => navigator.serviceWorker.ready.then(() => true));
  await page.waitForFunction(() => !!navigator.serviceWorker.controller);
}

test.describe("installability", () => {
  test("Chromium reports no installability errors", async ({ page }) => {
    await page.goto("/");
    await waitForControlledPage(page);
    const cdp = await page.context().newCDPSession(page);
    const { installabilityErrors } = await cdp.send("Page.getInstallabilityErrors");
    expect(installabilityErrors).toEqual([]);
  });

  test("the manifest has the members Chromium needs, with 192 and 512 icons that load", async ({ page, request }) => {
    await page.goto("/");
    const href = await page.locator('link[rel="manifest"]').getAttribute("href");
    expect(href).toBe("/manifest.webmanifest");
    const res = await request.get("/manifest.webmanifest");
    expect(res.headers()["content-type"]).toContain("application/manifest+json");
    const m = await res.json();
    expect(m).toMatchObject({ name: expect.any(String), short_name: expect.any(String), start_url: expect.any(String), display: "standalone", scope: "/" });
    expect(m.prefer_related_applications).not.toBe(true);
    const sizes = m.icons.map((i: { sizes: string }) => i.sizes);
    expect(sizes).toEqual(expect.arrayContaining(["192x192", "512x512"]));
    expect(m.icons.some((i: { purpose?: string }) => i.purpose === "maskable")).toBe(true);
    for (const icon of m.icons) expect((await request.get(icon.src)).status(), icon.src).toBe(200);
  });

  test("the service worker is version v4 and its shell cache holds the offline page", async ({ page }) => {
    await page.goto("/");
    await waitForControlledPage(page);
    const keys = await page.evaluate(() => caches.keys());
    expect(keys).toContain("shell-v4");
    const shell = await page.evaluate(async () => (await (await caches.open("shell-v4")).keys()).map((r) => new URL(r.url).pathname));
    expect(shell).toEqual(expect.arrayContaining(["/", "/library/", "/offline/"]));
  });
});

test.describe("offline", () => {
  test("Home and the Library reload offline after a first visit", async ({ page, context }) => {
    await page.goto("/");
    await waitForControlledPage(page);
    await page.goto("/library/");
    await expect(page.getByRole("heading", { level: 1, name: "Find your next step" })).toBeVisible();
    await context.setOffline(true);
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Find your next step" })).toBeVisible();
    await expect(page.locator("#library-list .card").first()).toBeVisible();
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "You're offline" })).toHaveCount(0);
  });

  test("a Library deep link (?type=article) renders the cached Library offline, with Articles selected", async ({ page, context }) => {
    await page.goto("/");
    await waitForControlledPage(page);
    await page.goto("/library/");
    await context.setOffline(true);
    await page.goto("/library/?type=article");
    await expect(page.getByRole("heading", { level: 1, name: "Find your next step" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 1, name: "You're offline" })).toHaveCount(0);
    await expect(page.locator('input[name="type"][value="article"]')).toBeChecked();
    await expect(page.locator('#library-list .card[data-type="article"]').first()).toBeVisible();
    await expect(page.locator('#library-list .card[data-type="training"]').first()).toBeHidden();
  });

  test("the literal /library/?type=articles also renders the cached Library offline (falls back to All)", async ({ page, context }) => {
    await page.goto("/");
    await waitForControlledPage(page);
    await page.goto("/library/");
    await context.setOffline(true);
    await page.goto("/library/?type=articles");
    await expect(page.getByRole("heading", { level: 1, name: "Find your next step" })).toBeVisible();
    await expect(page.locator("#library-list .card").first()).toBeVisible();
  });

  test("a page never visited shows /offline/ instead of a browser error", async ({ page, context }) => {
    await page.goto("/");
    await waitForControlledPage(page);
    await context.setOffline(true);
    await page.goto("/how-it-works/");
    await expect(page.getByRole("heading", { level: 1, name: "You're offline" })).toBeVisible();
    await expect(page.getByRole("link", { name: "Go to the home page" })).toBeVisible();
  });
});

test.describe("updates after a deploy", () => {
  test("pages are network-first: a changed server page wins over the cached copy, and the cache is refreshed", async ({ page }) => {
    await page.goto("/");
    await waitForControlledPage(page);
    await page.goto("/how-it-works/");
    const realTitle = await page.getByRole("heading", { level: 1 }).first().innerText();
    await expect.poll(() => page.evaluate(async () => !!(await (await caches.open("pages-v4")).match("/how-it-works/")))).toBe(true);

    // Simulate "the cache holds the pre-deploy page": overwrite the cached copy with an old one.
    await page.evaluate(async () => {
      const c = await caches.open("pages-v4");
      await c.put(location.origin + "/how-it-works/", new Response("<!doctype html><title>Old</title><h1>Old design</h1>", { headers: { "content-type": "text/html" } }));
    });

    await page.goto("/how-it-works/"); // online: the network response must be shown, not the cached one
    await expect(page.getByRole("heading", { level: 1 }).first()).toHaveText(realTitle);
    await expect(page.getByText("Old design")).toHaveCount(0);
    // and the fresh response replaced the old copy in the cache
    await expect.poll(() => page.evaluate(async () => (await (await (await caches.open("pages-v4")).match("/how-it-works/"))!.text()).includes("Old design"))).toBe(false);
  });

  test("old caches from earlier versions are deleted on activate", async ({ page }) => {
    await page.goto("/");
    await waitForControlledPage(page);
    const names = await page.evaluate(() => caches.keys());
    expect(names.filter((n) => /-v[0-3]$/.test(n))).toEqual([]);
  });
});

test.describe("what must never be cached", () => {
  test("after a signed-in console session, Cache Storage holds nothing from /api/, /agents/ or the auth proxy", async ({ page, request }) => {
    await resetMock(request);
    await page.goto("/");
    await waitForControlledPage(page);
    await page.goto("/agents/");
    await waitForControlledPage(page);
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    await proposeInChat(page);
    await page.getByRole("button", { name: "Review changes" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Review 1 change" })).toBeVisible();

    const cached = await page.evaluate(async () => {
      const out: string[] = [];
      for (const name of await caches.keys()) for (const r of await (await caches.open(name)).keys()) out.push(`${name} ${new URL(r.url).pathname}`);
      return out;
    });
    expect(cached.length, "the cache is not empty, so the check means something").toBeGreaterThan(3);
    expect(cached.filter((e) => /\s\/(api|agents|supabase|console|login)(\/|$)/.test(e))).toEqual([]);
  });
});
