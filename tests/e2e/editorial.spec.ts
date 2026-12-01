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
    await expect(page.locator("#install-sheet-title")).toBeFocused();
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

const IOS_STYLE = "html { font-size: 200% !important; }";

/** Focus every link in the footer and return the ones that are covered or that sit under the tab bar. */
async function obscuredFooterLinks(page: import("@playwright/test").Page) {
  const links = page.locator("footer a");
  const count = await links.count();
  const bad: string[] = [];
  for (let i = 0; i < count; i++) {
    await links.nth(i).focus();
    const r = await page.evaluate((idx) => {
      const el = document.querySelectorAll("footer a")[idx] as HTMLElement;
      const bar = document.querySelector(".tabbar")?.getBoundingClientRect();
      for (const q of el.getClientRects()) {
        const hit = document.elementFromPoint(q.left + q.width / 2, q.top + q.height / 2);
        if (!hit || !(hit === el || el.contains(hit))) return `covered by ${hit?.tagName}.${hit?.className}`;
        if (bar && q.bottom > bar.top) return `under the tab bar (${q.bottom} > ${bar.top})`;
      }
      return "";
    }, i);
    if (r) bad.push(`${(await links.nth(i).innerText()).trim()}: ${r}`);
  }
  return bad;
}

test.describe("iOS hint does not obscure focus (WCAG 2.4.11)", () => {
  test.use({ userAgent: IPHONE_UA, viewport: { width: 320, height: 640 } });

  test("hint is in page flow, not fixed over the content", async ({ page }) => {
    await page.goto("/guide/");
    const hint = page.locator("[data-ios-hint]");
    await expect(hint).toBeVisible();
    expect(await hint.evaluate((el) => getComputedStyle(el).position)).not.toBe("fixed");
    expect(await hint.evaluate((el) => getComputedStyle(el.parentElement as Element).position)).not.toBe("fixed");
  });

  test("with the hint showing at 320 px, no footer link is covered when focused", async ({ page }) => {
    await page.goto("/guide/");
    await expect(page.locator("[data-ios-hint]")).toBeVisible();
    expect(await obscuredFooterLinks(page)).toEqual([]);
  });

  test("with the hint showing at 320 px and 200% text, no footer link is covered when focused", async ({ page }) => {
    await page.goto("/guide/");
    await page.addStyleTag({ content: IOS_STYLE });
    await expect(page.locator("[data-ios-hint]")).toBeVisible();
    expect(await obscuredFooterLinks(page)).toEqual([]);
  });

  test("the hint's own buttons can be focused and are not under the tab bar at 200% text", async ({ page }) => {
    await page.goto("/guide/");
    await page.addStyleTag({ content: IOS_STYLE });
    for (const name of ["Show me how", "Not now"]) {
      const b = page.locator("[data-ios-hint]").getByRole("button", { name });
      await b.focus();
      await expect(b).toBeFocused();
      const box = await b.evaluate((el) => {
        const r = el.getBoundingClientRect();
        const hit = document.elementFromPoint(r.left + r.width / 2, r.top + r.height / 2);
        return { covered: !(hit === el || el.contains(hit)), bottom: r.bottom, barTop: document.querySelector(".tabbar")!.getBoundingClientRect().top };
      });
      expect(box.covered, `${name} covered`).toBe(false);
      expect(box.bottom, `${name} above tab bar`).toBeLessThanOrEqual(box.barTop);
    }
  });
});

test.describe("Home: Not now moves focus", () => {
  test.use({ userAgent: IPHONE_UA });

  test("Not now in the Get the app band focuses #ready-title and remembers the choice", async ({ page }) => {
    await page.goto("/");
    await page.locator(".band-app").getByRole("button", { name: "Not now" }).click();
    await expect(page.locator("#ready-title")).toBeFocused();
    await expect(page.locator("html")).toHaveAttribute("data-install-state", "none");
  });
});

test.describe("card focus ring", () => {
  test("a focused Library card shows a visible, unclipped ring", async ({ page }) => {
    await page.goto("/library/");
    const card = page.locator("#library-list .card--article").first();
    const link = card.locator(".card__link").first();
    await link.focus();
    await page.keyboard.press("Shift+Tab");
    await page.keyboard.press("Tab"); // arrive by keyboard so :focus-visible applies
    await expect(link).toBeFocused();
    const info = await card.evaluate((c) => {
      const a = c.querySelector(".card__link") as HTMLElement;
      const ring = getComputedStyle(a, "::after");
      let clipped = false;
      for (let el: HTMLElement | null = a; el && el !== document.body; el = el.parentElement) {
        const o = getComputedStyle(el);
        if (o.overflow !== "visible" || o.overflowX !== "visible" || o.overflowY !== "visible") { if (el === c || c.contains(el) || el.contains(c)) clipped = clipped || el === c; }
      }
      return { style: ring.outlineStyle, width: parseFloat(ring.outlineWidth), color: ring.outlineColor, cardOverflow: getComputedStyle(c).overflow, clipped };
    });
    expect(info.style).not.toBe("none");
    expect(info.width).toBeGreaterThanOrEqual(2);
    expect(info.cardOverflow, "overflow:hidden on the card would clip the outer ring").toBe("visible");
    expect(info.clipped).toBe(false);
  });
});
