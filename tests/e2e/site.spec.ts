// Site tests: every route renders, nav works, phone layout, tab bar vs focus, search under the real CSP.
import { test, expect } from "@playwright/test";
import fs from "node:fs";
import { PUBLIC_ROUTES, contentSlugs } from "./helpers";

const NETLIFY_CSP = (() => {
  const toml = fs.readFileSync("netlify.toml", "utf8");
  const m = /Content-Security-Policy\s*=\s*"([^"]+)"/.exec(toml);
  if (!m) throw new Error("no CSP in netlify.toml");
  return m[1];
})();

test.describe("routes", () => {
  test("the content folder has the 7 library items the plan expects", () => {
    expect(contentSlugs()).toHaveLength(7);
  });

  for (const route of [...PUBLIC_ROUTES, "/agents/"]) {
    test(`${route} renders with exactly one visible h1`, async ({ page }) => {
      const res = await page.goto(route);
      expect(res?.status()).toBe(200);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expect(page.locator("html")).toHaveAttribute("lang", "en");
    });
  }

  test("an unknown path returns the 404 page with one h1", async ({ page }) => {
    const res = await page.goto("/this-page-does-not-exist/");
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  });

  test("every page links the manifest", async ({ request }) => {
    for (const route of PUBLIC_ROUTES) {
      const html = await (await request.get(route)).text();
      expect(html, route).toContain('rel="manifest"');
    }
  });
});

test.describe("navigation", () => {
  test("every internal link on Home, Library and an item page resolves", async ({ page, request }) => {
    const hrefs = new Set<string>();
    for (const route of ["/", "/library/", `/library/${contentSlugs()[0]}/`]) {
      await page.goto(route);
      for (const href of await page.locator("a[href]").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute("href") || ""))) {
        if (href.startsWith("/") && !href.startsWith("//")) hrefs.add(href.split("#")[0] || "/");
      }
    }
    expect(hrefs.size).toBeGreaterThan(5);
    for (const href of hrefs) {
      const res = await request.get(href);
      expect(res.status(), `GET ${href}`).toBe(200);
    }
  });

  test("the tab bar and header links go where their labels say", async ({ page }) => {
    await page.goto("/");
    // The tab bar is phone-only (hidden from 768 px); wider screens list the same links in the Secondary header nav.
    const tabs = page.getByRole("navigation", { name: (await page.locator(".tabbar").isVisible()) ? "Main" : "Secondary" });
    await tabs.getByRole("link", { name: "Library" }).click();
    await expect(page).toHaveURL(/\/library\/$/);
    await expect(page.getByRole("heading", { level: 1, name: "Find your next step" })).toBeVisible();
    await tabs.getByRole("link", { name: "Resources" }).click();
    await expect(page).toHaveURL(/\/resources\/$/);
    await page.getByRole("navigation", { name: "Secondary" }).getByRole("link", { name: "How it works" }).click();
    await expect(page).toHaveURL(/\/how-it-works\/$/);
    await page.getByRole("navigation", { name: "Secondary" }).getByRole("link", { name: "Guide" }).click();
    await expect(page).toHaveURL(/\/guide\/$/);
    await page.getByRole("link", { name: "The Solo Journal" }).first().click();
    await expect(page).toHaveURL(/\/$/);
  });
});

test.describe("phone layout", () => {
  test.use({ viewport: { width: 320, height: 640 } });

  for (const route of [...PUBLIC_ROUTES, "/agents/"]) {
    test(`${route} has no horizontal scroll at 320 px`, async ({ page }) => {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      const m = await page.evaluate(() => ({ scroll: document.documentElement.scrollWidth, client: document.documentElement.clientWidth }));
      expect(m.client).toBe(320);
      expect(m.scroll, `scrollWidth ${m.scroll} vs clientWidth ${m.client}`).toBeLessThanOrEqual(m.client);
    });
  }

  test("the fixed tab bar never covers a focused footer link (WCAG 2.4.11)", async ({ page }) => {
    await page.goto("/");
    const links = page.locator("footer a");
    const count = await links.count();
    expect(count).toBeGreaterThan(3);
    const tabbar = page.locator(".tabbar");
    await expect(tabbar).toBeVisible();
    for (let i = 0; i < count; i++) {
      // Tab to the link with the real keyboard so scroll-padding applies, as for a keyboard user.
      await links.nth(i).focus();
      const r = await page.evaluate((idx) => {
        const el = document.querySelectorAll("footer a")[idx] as HTMLElement;
        const a = el.getBoundingClientRect();
        const b = (document.querySelector(".tabbar") as HTMLElement).getBoundingClientRect();
        return { linkTop: a.top, linkBottom: a.bottom, barTop: b.top, active: document.activeElement === el, vh: innerHeight };
      }, i);
      expect(r.active, `footer link ${i} focused`).toBe(true);
      expect(r.linkBottom, `footer link ${i} bottom ${r.linkBottom} must be above tab bar top ${r.barTop}`).toBeLessThanOrEqual(r.barTop);
      expect(r.linkTop).toBeGreaterThanOrEqual(0);
    }
  });
});

test.describe("library search under the real CSP", () => {
  test("the page is served with the CSP from netlify.toml", async ({ request }) => {
    const res = await request.get("/library/");
    expect(res.headers()["content-security-policy"]).toBe(NETLIFY_CSP);
    expect(res.headers()["x-content-type-options"]).toBe("nosniff");
  });

  test("typing a word filters the list, a nonsense word shows the empty message, no CSP violation", async ({ page }) => {
    const problems: string[] = [];
    page.on("console", (m) => { if (/content security policy|refused to/i.test(m.text())) problems.push(m.text()); });
    page.on("pageerror", (e) => problems.push(e.message));
    await page.goto("/library/");
    const search = page.getByRole("searchbox", { name: "Search the library" });
    await expect(search).toBeVisible();
    const cards = page.locator("#library-list .card");
    const total = await cards.count();
    expect(total).toBe(contentSlugs().length);

    await search.fill("hours");
    // Wait on the outcome (an unrelated card hides), not on the status text, which already says "7 results" before the search runs.
    await expect(page.locator('#library-list .card[data-slug="first-offer-worksheet"]')).toBeHidden();
    await expect(page.locator('#library-list .card[data-slug="sell-the-result-not-the-hours"]')).toBeVisible();
    await expect(page.locator("#library-hint")).toBeEmpty();
    await expect(page.locator("#live-status")).toHaveText(/^[1-6] results?$/);

    await search.fill("zzzqqxxnotaword");
    await expect(page.locator("#library-empty")).toBeVisible();
    await expect(page.locator("#live-status")).toHaveText("0 results");

    await search.fill("");
    await expect(page.locator("#library-empty")).toBeHidden();
    await expect(page.locator("#live-status")).toHaveText(`${total} results`);
    expect(problems).toEqual([]);
  });

  test("the type chips filter the list", async ({ page }) => {
    await page.goto("/library/");
    await page.locator("label.tag", { hasText: "Training" }).click();
    await expect(page.locator("#live-status")).toHaveText("2 results");
  });
});

test.describe("owner TODO comments", () => {
  test("TODO(owner) never reaches the rendered pages, as HTML or as text", async ({ page, request }) => {
    for (const route of PUBLIC_ROUTES) {
      const html = await (await request.get(route)).text();
      expect(html, `${route} raw HTML`).not.toContain("TODO(owner)");
    }
    await page.goto("/library/one-next-step-per-page/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.locator("body")).not.toContainText("TODO(owner)");
    expect(await page.content()).not.toContain("TODO(owner)");
  });
});
