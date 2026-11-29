// Worked example: good Playwright tests (playwright.dev/docs/best-practices, /docs/network).
// - user-facing locators (getByRole), web-first assertions that wait, no waitForTimeout
// - third-party/server data mocked with page.route so tests are fast and deterministic
// - every screen state tested: loaded and empty
import { test, expect } from "@playwright/test";

const PAGE = "/qa-engineer/examples/delayed-library.html";

test("loaded state: renders items from the content index", async ({ page }) => {
  await page.route("**/content/index.json", async (route) => {
    await new Promise((r) => setTimeout(r, 300)); // simulate a slow network; the assertions below just wait
    await route.fulfill({ json: [{ title: "Price your first offer" }, { title: "The offer ladder" }] });
  });
  await page.goto(PAGE);
  await expect(page.getByRole("status")).toHaveText("2 items");          // retries until true (default 5 s)
  await expect(page.getByRole("listitem")).toHaveText(["Price your first offer", "The offer ladder"]);
});

test("empty state: tells the user what to expect", async ({ page }) => {
  await page.route("**/content/index.json", (route) => route.fulfill({ json: [] }));
  await page.goto(PAGE);
  await expect(page.getByRole("status")).toHaveText("Nothing here yet. New posts appear every week.");
  await expect(page.getByRole("listitem")).toHaveCount(0);
});

test("error state: a failed index request still leaves a usable page", async ({ page }) => {
  await page.route("**/content/index.json", (route) => route.fulfill({ status: 500, body: "boom" }));
  await page.goto(PAGE);
  await expect(page.getByRole("heading", { level: 1, name: "Library" })).toBeVisible();
  await expect(page.getByRole("status")).not.toHaveText("Loading…");
});
