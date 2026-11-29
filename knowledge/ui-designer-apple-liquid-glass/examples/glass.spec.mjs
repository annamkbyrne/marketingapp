// Proves the tokens + glass tab bar meet WCAG AA contrast in light and dark, keep 44px targets,
// and switch to a solid surface when the user asks for more contrast (HIG: Increase Contrast).
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PAGE = "/ui-designer-apple-liquid-glass/examples/glass-tab-bar.html";

for (const colorScheme of ["light", "dark"]) {
  test(`no WCAG A/AA violations, including color contrast (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto(PAGE);
    const results = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
    expect(results.violations).toEqual([]);
  });
}

test("every tab is at least 44×44 CSS px (HIG default control size)", async ({ page }) => {
  await page.goto(PAGE);
  for (const tab of await page.getByRole("navigation", { name: "Main" }).getByRole("link").all()) {
    const box = await tab.boundingBox();
    expect(box.width).toBeGreaterThanOrEqual(44);
    expect(box.height).toBeGreaterThanOrEqual(44);
  }
});

test("glass uses backdrop blur by default and a solid surface under prefers-contrast: more", async ({ page }) => {
  await page.goto(PAGE);
  const nav = page.getByRole("navigation", { name: "Main" });
  expect(await nav.evaluate((el) => getComputedStyle(el).backdropFilter)).toContain("blur");
  await page.emulateMedia({ contrast: "more" });
  expect(await nav.evaluate((el) => getComputedStyle(el).backdropFilter)).toBe("none");
  expect(await nav.evaluate((el) => getComputedStyle(el).backgroundColor)).toBe("rgb(255, 255, 255)");
});

// axe reports text on glass as "needs review" (it can't see through backdrop-filter), so check it ourselves:
// blend the glass tint over the extreme colors that can scroll underneath (blur only averages them, so the
// extremes are the worst case) and require WCAG AA 4.5:1 for every tab label in both themes.
const BACKDROPS = ["#d9a441", "#1f3a5f", "#000000", "#ffffff"];
const lum = ([r, g, b]) => { const c = [r, g, b].map((v) => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; }); return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2]; };
const ratio = (a, b) => { const [x, y] = [lum(a), lum(b)].sort((m, n) => n - m); return (x + 0.05) / (y + 0.05); };
const hex = (h) => [1, 3, 5].map((i) => parseInt(h.slice(i, i + 2), 16));
const parseRgb = (s) => s.match(/[\d.]+/g).map(Number); // "rgb(r, g, b)" or "rgba(r, g, b, a)"

for (const colorScheme of ["light", "dark"]) {
  test(`tab labels on glass stay ≥ 4.5:1 over any backdrop (${colorScheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme });
    await page.goto(PAGE);
    const nav = page.getByRole("navigation", { name: "Main" });
    const [r, g, b, a = 1] = parseRgb(await nav.evaluate((el) => getComputedStyle(el).backgroundColor));
    for (const link of await nav.getByRole("link").all()) {
      const fg = parseRgb(await link.evaluate((el) => getComputedStyle(el).color));
      for (const back of BACKDROPS.map(hex)) {
        const bg = [r, g, b].map((c, i) => c * a + back[i] * (1 - a));
        expect(ratio(fg, bg), `${await link.innerText()} over ${back}`).toBeGreaterThanOrEqual(4.5);
      }
    }
  });
}
