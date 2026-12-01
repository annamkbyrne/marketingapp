// /book/ in the default build: the "Soon" state (src/lib/site.ts BOOKING_URL = "").
// The Open state is covered by unit tests (tests/unit/lib/site-booking.test.ts) and a manual check; see docs/05.
import { test, expect } from "@playwright/test";

test.describe("/book/ (Soon state)", () => {
  test("has exactly one h1 and says booking opens soon", async ({ page }) => {
    const res = await page.goto("/book/");
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(page.getByRole("main").getByText("Booking opens soon").first()).toBeVisible();
  });

  test("has no link to an external origin anywhere in main", async ({ page, baseURL }) => {
    await page.goto("/book/");
    const origin = new URL(baseURL!).origin;
    const hrefs = await page.locator("main a[href]").evaluateAll((as) => as.map((a) => (a as HTMLAnchorElement).href));
    expect(hrefs.length).toBeGreaterThan(0); // guards against an empty selector passing for the wrong reason
    expect(hrefs.filter((h) => new URL(h).origin !== origin)).toEqual([]);
    await expect(page.locator("main a[target], main a[href^='http']:not([href*='localhost'])")).toHaveCount(0);
  });

  test("has no booking button and offers the Browse the library fallback", async ({ page }) => {
    await page.goto("/book/");
    await expect(page.locator("[data-book-cta]")).toHaveCount(0);
    const browse = page.getByRole("main").getByRole("link", { name: "Browse the library" });
    await expect(browse).toBeVisible();
    await expect(browse).toHaveAttribute("href", "/library/");
  });

  test("shows no owner TODO text, visible or in the HTML source", async ({ page, request }) => {
    await page.goto("/book/");
    await expect(page.locator("body")).not.toContainText(/TODO/i);
    const html = await (await request.get("/book/")).text();
    expect(html).not.toMatch(/TODO\(owner\)/i);
  });
});

test.describe("entry points to /book/ (Soon state)", () => {
  test("the footer has a Book a call link to /book/ on every page size", async ({ page }) => {
    await page.goto("/");
    const link = page.getByRole("contentinfo").getByRole("link", { name: "Book a call" });
    await expect(link).toHaveAttribute("href", "/book/");
  });

  test("the header has a Book a call link on wide screens and hides it on phones", async ({ page }) => {
    await page.goto("/");
    // CSS locator: a display:none link is not in the accessibility tree, so getByRole would not find it on a phone.
    const link = page.locator("header a[href='/book/']");
    await expect(link).toHaveCount(1);
    await expect(link).toHaveText("Book a call");
    const wide = (page.viewportSize()?.width ?? 0) >= 768;
    if (wide) await expect(link).toBeVisible();
    else await expect(link).toBeHidden();
  });

  test("the Home booking panel is absent", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    await expect(page.locator("#home-book")).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Book a free 20-minute call" })).toHaveCount(0);
  });

  for (const slug of ["pricing-worksheet", "draft-your-first-offer"]) {
    test(`the next_step link on ${slug} reaches /book/`, async ({ page }) => {
      await page.goto(`/library/${slug}/`);
      const cta = page.getByRole("link", { name: "Book a free 20-minute call" }).first();
      await expect(cta).toHaveAttribute("href", "/book/");
      await cta.click();
      await expect(page).toHaveURL(/\/book\/$/);
      await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
    });
  }
});
