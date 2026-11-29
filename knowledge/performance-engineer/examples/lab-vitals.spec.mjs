// Worked example: lab-measure LCP, CLS and JS weight on the article template under a throttled phone profile,
// and fail when a budget is exceeded. (Field data with the web-vitals library needs owner approval: docs/01 privacy.)
import { test, expect } from "@playwright/test";
import { readFileSync } from "node:fs";

const budgets = JSON.parse(readFileSync(new URL("./budgets.json", import.meta.url), "utf8"));
const PAGE = "/frontend-engineer/examples/article.html";

test("article meets the LCP, CLS, JS and image budgets on slow 4G", async ({ page }) => {
  const cdp = await page.context().newCDPSession(page);
  await cdp.send("Network.enable");
  await cdp.send("Network.emulateNetworkConditions", { offline: false, latency: 150, downloadThroughput: (1.6 * 1024 * 1024) / 8, uploadThroughput: (750 * 1024) / 8 });
  await cdp.send("Emulation.setCPUThrottlingRate", { rate: 4 });

  await page.addInitScript(() => {
    window.__vitals = { lcp: 0, cls: 0 };
    new PerformanceObserver((l) => { for (const e of l.getEntries()) window.__vitals.lcp = e.startTime; }).observe({ type: "largest-contentful-paint", buffered: true });
    new PerformanceObserver((l) => { for (const e of l.getEntries()) if (!e.hadRecentInput) window.__vitals.cls += e.value; }).observe({ type: "layout-shift", buffered: true });
  });
  await page.goto(PAGE, { waitUntil: "load" });
  await page.waitForTimeout(500); // let the final LCP entry settle; measurement only, not an assertion wait
  const vitals = await page.evaluate(() => window.__vitals);
  const resources = await page.evaluate(() => performance.getEntriesByType("resource").map((r) => ({ name: r.name, type: r.initiatorType, bytes: r.encodedBodySize })));

  const jsKb = resources.filter((r) => r.type === "script").reduce((s, r) => s + r.bytes, 0) / 1024;
  const heroKb = (resources.find((r) => r.name.endsWith("icon-512.png"))?.bytes ?? 0) / 1024;
  console.log(`LCP ${Math.round(vitals.lcp)} ms · CLS ${vitals.cls.toFixed(3)} · JS ${jsKb.toFixed(1)} KB · hero ${heroKb.toFixed(1)} KB`);

  expect(vitals.lcp).toBeGreaterThan(0);
  expect(vitals.lcp).toBeLessThanOrEqual(budgets.lcp_ms);
  expect(vitals.cls).toBeLessThanOrEqual(budgets.cls);
  expect(jsKb).toBeLessThanOrEqual(budgets.js_kb_reading_pages);
  expect(heroKb).toBeLessThanOrEqual(budgets.hero_image_kb);
});
