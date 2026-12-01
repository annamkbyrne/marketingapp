// Editorial redesign coverage (owner: qa-engineer / Tess): Library type deep links, Home Continue card,
// install sheet, install-state hooks, iOS hint, and footer links on a phone.
// The Library filter values are the content types: blog, article, training, resource ("articles" is NOT one of them).
import { test, expect } from "@playwright/test";
import { STATIC_ROUTES, contentSlugs } from "./helpers";

const IPHONE_UA =
  "Mozilla/5.0 (iPhone; CPU iPhone OS 17_4 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.4 Mobile/15E148 Safari/604.1";
const ANDROID_UA =
  "Mozilla/5.0 (Linux; Android 14; Pixel 7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Mobile Safari/537.36";
const TRAINING = "draft-your-first-offer";

test.describe("library deep links (?type=)", () => {
  test("?type=article preselects the Articles tag and filters the list", async ({ page }) => {
    await page.goto("/library/?type=article");
    const articles = page.locator('#library-list .card[data-type="article"]');
    const expected = await articles.count();
    expect(expected, "the library has articles").toBeGreaterThan(0);
    await expect(page.locator('input[name="type"][value="article"]')).toBeChecked();
    await expect(page.locator("label.tag", { hasText: "Article" })).toBeVisible();
    await expect(page.locator("#live-status")).toHaveText(`${expected} results`);
    await expect(page.locator('#library-list .card:not([hidden])')).toHaveCount(expected);
    await expect(page.locator('#library-list .card[data-type="training"]').first()).toBeHidden();
  });

  test("an unknown type falls back to All, including the plural 'articles'", async ({ page }) => {
    for (const bad of ["articles", "nonsense", "all", ""]) {
      await page.goto(`/library/?type=${bad}`);
      await expect(page.locator('input[name="type"][value="all"]'), `type=${bad}`).toBeChecked();
      await expect(page.locator("#library-list .card:not([hidden])"), `type=${bad}`).toHaveCount(contentSlugs().length);
    }
  });

  test("the count is announced once for a deep link", async ({ page }) => {
    await page.addInitScript(() => {
      const w = window as unknown as { __live: string[] };
      w.__live = [];
      new MutationObserver((records) => {
        for (const r of records) {
          const el = r.target.nodeType === 3 ? r.target.parentElement : (r.target as Element);
          if (el && el.id === "live-status" && el.textContent) w.__live.push(el.textContent);
        }
      }).observe(document, { subtree: true, childList: true, characterData: true });
    });
    await page.goto("/library/?type=article");
    await expect(page.locator("#live-status")).toHaveText(/^\d+ results?$/);
    const announced = await page.evaluate(() => (window as unknown as { __live: string[] }).__live);
    expect(announced, `live-status writes: ${JSON.stringify(announced)}`).toHaveLength(1);
  });

  test("the footer Articles link opens the Library with Articles selected", async ({ page }) => {
    await page.goto("/how-it-works/");
    await page.locator("footer").getByRole("link", { name: "Articles" }).click();
    await expect(page).toHaveURL(/\/library\/\?type=article$/);
    await expect(page.locator('input[name="type"][value="article"]')).toBeChecked();
  });
});

test.describe("Home: Continue vs Start here", () => {
  test("Start here shows when nothing was opened", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 2, name: "Start here" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Continue where you left off" })).toBeHidden();
  });

  test("visiting a training item sets sj-last-lesson and Home shows Continue instead of Start here", async ({ page }) => {
    await page.goto(`/library/${TRAINING}/`);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect.poll(() => page.evaluate(() => localStorage.getItem("sj-last-lesson"))).toBe(TRAINING);
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 2, name: "Continue where you left off" })).toBeVisible();
    await expect(page.getByRole("link", { name: /^Continue lesson \d+:/ })).toHaveAttribute("href", `/library/${TRAINING}/`);
    await expect(page.getByRole("heading", { level: 2, name: "Start here" })).toBeHidden();
  });

  test("a slug that matches no lesson leaves Start here in place", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => localStorage.setItem("sj-last-lesson", "no-such-lesson"));
    await page.reload();
    await expect(page.getByRole("heading", { level: 2, name: "Start here" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: "Continue where you left off" })).toBeHidden();
  });

  test("opening a non-training item does not set sj-last-lesson", async ({ page }) => {
    await page.goto("/library/one-next-step-per-page/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("sj-last-lesson"))).toBeNull();
  });
});

test.describe("install sheet", () => {
  test.use({ userAgent: ANDROID_UA });

  test("opens from the footer, Escape closes it, focus returns to the opener", async ({ page }) => {
    await page.goto("/guide/");
    const opener = page.locator("footer [data-open-install-sheet]");
    await expect(opener).toBeVisible();
    const sheet = page.locator("dialog#install-sheet");
    await expect(sheet).not.toHaveAttribute("open", /.*/);
    await opener.focus();
    await opener.click();
    await expect(sheet).toBeVisible();
    await expect(sheet).toHaveAttribute("open", "");
    await expect(page.getByRole("dialog", { name: "Install on your phone" })).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(sheet).toBeHidden();
    await expect(opener).toBeFocused();
  });

  test("the Close button also closes it and returns focus", async ({ page }) => {
    await page.goto("/guide/");
    const opener = page.locator("footer [data-open-install-sheet]");
    await opener.click();
    await page.locator("dialog#install-sheet [data-close-install-sheet]").click();
    await expect(page.locator("dialog#install-sheet")).toBeHidden();
    await expect(opener).toBeFocused();
  });
});

test.describe("install state hooks", () => {
  test.use({ userAgent: ANDROID_UA });

  test("beforeinstallprompt shows the install buttons and hides the fallback; appinstalled reverses it", async ({ page }) => {
    await page.goto("/");
    const root = page.locator("html");
    const buttons = page.locator("[data-install-button]");
    const fallback = page.locator("[data-install-fallback]");
    await expect(root).toHaveAttribute("data-install-state", "none");
    await expect(buttons.first()).toBeHidden();
    await expect(fallback).toBeVisible();

    await page.evaluate(() => {
      const e = new Event("beforeinstallprompt", { cancelable: true });
      Object.assign(e, { prompt: () => Promise.resolve(), userChoice: Promise.resolve({ outcome: "dismissed" }) });
      window.dispatchEvent(e);
    });
    await expect(root).toHaveAttribute("data-install-state", "available");
    await expect(page.locator("main [data-install-button], .band-app [data-install-button]").first()).toBeVisible();
    await expect(page.locator("footer [data-install-button]")).toBeVisible();
    await expect(fallback).toBeHidden();

    await page.evaluate(() => window.dispatchEvent(new Event("appinstalled")));
    await expect(root).toHaveAttribute("data-install-state", "none");
    await expect(buttons.first()).toBeHidden();
    await expect(page.locator("footer [data-install-button]")).toBeHidden();
    await expect(fallback).toBeVisible();
  });

  test("tapping Install calls prompt() once and hides the buttons", async ({ page }) => {
    await page.goto("/");
    await page.evaluate(() => {
      const w = window as unknown as { __prompted: number };
      w.__prompted = 0;
      const e = new Event("beforeinstallprompt", { cancelable: true });
      Object.assign(e, { prompt: () => { w.__prompted++; return Promise.resolve(); } });
      window.dispatchEvent(e);
    });
    await page.locator("footer [data-install-button]").click();
    await expect.poll(() => page.evaluate(() => (window as unknown as { __prompted: number }).__prompted)).toBe(1);
    await expect(page.locator("footer [data-install-button]")).toBeHidden();
  });
});

test.describe("iOS hint (UA-driven)", () => {
  test.describe("iPhone user agent", () => {
    test.use({ userAgent: IPHONE_UA });

    test("hidden on Home, shown on another page, hidden again after Not now", async ({ page }) => {
      await page.goto("/");
      await expect(page.locator("html")).toHaveAttribute("data-install-state", "available");
      await expect(page.locator("[data-ios-hint]")).toBeHidden();
      await page.goto("/how-it-works/");
      const hint = page.locator("[data-ios-hint]");
      await expect(hint).toBeVisible();
      await hint.getByRole("button", { name: "Not now" }).click();
      await expect(hint).toBeHidden();
      await page.goto("/guide/");
      await expect(page.locator("[data-ios-hint]")).toBeHidden();
    });
  });

  test.describe("Android user agent", () => {
    test.use({ userAgent: ANDROID_UA });

    test("never shown", async ({ page }) => {
      await page.goto("/how-it-works/");
      await expect(page.locator("html")).toHaveAttribute("data-install-state", "none");
      await expect(page.locator("[data-ios-hint]")).toBeHidden();
    });
  });
});

test.describe("footer on a phone", () => {
  test.use({ viewport: { width: 360, height: 640 } });

  const routes = [...STATIC_ROUTES.filter((r) => r !== "/offline/"), "/library/one-next-step-per-page/"];

  test("every footer link resolves", async ({ page, request }) => {
    await page.goto("/");
    const hrefs = await page.locator("footer nav a").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).getAttribute("href") || ""));
    expect(hrefs.length).toBeGreaterThanOrEqual(10);
    for (const href of hrefs) expect((await request.get(href)).status(), `GET ${href}`).toBe(200);
  });

  for (const route of routes) {
    test(`${route}: each footer link, once focused, is not covered by the tab bar`, async ({ page }) => {
      await page.goto(route);
      await expect(page.locator(".tabbar")).toBeVisible();
      const links = page.locator("footer a");
      const count = await links.count();
      expect(count).toBeGreaterThan(10);
      for (let i = 0; i < count; i++) {
        await links.nth(i).focus();
        const r = await page.evaluate((idx) => {
          const el = document.querySelectorAll("footer a")[idx] as HTMLElement;
          const a = el.getBoundingClientRect();
          const bar = (document.querySelector(".tabbar") as HTMLElement).getBoundingClientRect();
          // An inline link can wrap onto two lines; its bounding box centre may sit in a gap, so test each line box.
          let coveredBy = "";
          for (const q of el.getClientRects()) {
            const hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
            if (!hit || !(hit === el || el.contains(hit))) { coveredBy = hit ? `${hit.tagName.toLowerCase()}${hit.className ? "." + hit.className : ""} inside ${hit.closest("[data-ios-hint], .site-header, .tabbar, .toast-region, header")?.className || "?"}` : "nothing"; break; }
          }
          const hitIsLink = coveredBy === "";
          return { bottom: a.bottom, barTop: bar.top, top: a.top, hitIsLink, coveredBy, active: document.activeElement === el, text: el.textContent?.trim() };
        }, i);
        expect(r.active, `link ${i} (${r.text}) focused`).toBe(true);
        expect(r.hitIsLink, `link ${i} (${r.text}) covered by ${r.coveredBy}; must be the topmost element at the centre of each of its line boxes`).toBe(true);
        expect(r.bottom, `link ${i} (${r.text}) bottom ${r.bottom} vs tab bar top ${r.barTop}`).toBeLessThanOrEqual(r.barTop);
        expect(r.top).toBeGreaterThanOrEqual(0);
      }
    });
  }
});
