// Proves the article template is semantic and accessible: landmarks, one h1, ordered headings,
// alt text, no JS needed to read, and no axe WCAG 2.2 A/AA violations in light or dark mode.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PAGE = "/frontend-engineer/examples/article.html";

test("structure: landmarks, a single h1, headings never skip a level", async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.getByRole("main")).toHaveCount(1);
  await expect(page.getByRole("banner")).toHaveCount(1);
  await expect(page.getByRole("contentinfo")).toHaveCount(1);
  await expect(page.getByRole("heading", { level: 1 })).toHaveCount(1);
  const levels = await page.locator("h1,h2,h3,h4,h5,h6").evaluateAll((hs) => hs.map((h) => Number(h.tagName[1])));
  for (let i = 1; i < levels.length; i++) expect(levels[i] - levels[i - 1]).toBeLessThanOrEqual(1);
  await expect(page.getByRole("img")).toHaveAttribute("alt", /.+/);
});

test("readable with JavaScript disabled", async ({ browser }) => {
  const ctx = await browser.newContext({ javaScriptEnabled: false });
  const page = await ctx.newPage();
  await page.goto(PAGE);
  await expect(page.getByRole("link", { name: "Book a pricing review" })).toBeVisible();
  await ctx.close();
});

for (const colorScheme of ["light", "dark"]) {
  test(`axe: no WCAG 2.2 A/AA violations (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto(PAGE);
    expect((await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze()).violations).toEqual([]);
  });
}
