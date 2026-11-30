// Accessibility: axe (WCAG 2.0/2.1/2.2 A and AA rules) on every public route and on the console states.
// axe finds only part of the problems (docs/05): the manual keyboard and screen reader passes still apply.
import { test, expect, type Page } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";
import { PUBLIC_ROUTES, openChatWith, proposeInChat, resetMock, sendChat, signIn, signInAsOwner, MEMBER } from "./helpers";

const TAGS = ["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"];

async function expectNoViolations(page: Page, label: string) {
  const results = await new AxeBuilder({ page }).withTags(TAGS).analyze();
  const summary = results.violations.map((v) => `${v.impact} ${v.id}: ${v.help} (${v.nodes.length}) e.g. ${v.nodes[0]?.target.join(" ")}`);
  expect(summary, `${label}: axe violations`).toEqual([]);
}

test.describe("public pages", () => {
  for (const route of [...PUBLIC_ROUTES, "/agents/"]) {
    test(`${route} has no axe violations`, async ({ page }) => {
      await page.goto(route);
      await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
      await expectNoViolations(page, route);
    });
  }

  test("the 404 page has no axe violations", async ({ page }) => {
    await page.goto("/no-such-page/");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectNoViolations(page, "404");
  });

  test("the library with a search result list has no axe violations", async ({ page }) => {
    await page.goto("/library/");
    await page.getByRole("searchbox", { name: "Search the library" }).fill("hours");
    await expect(page.locator('#library-list .card[data-slug="first-offer-worksheet"]')).toBeHidden();
    await expectNoViolations(page, "library search");
  });
});

test.describe("console states", () => {
  test.beforeEach(async ({ request }) => { await resetMock(request); });

  test("signed-out sign-in panel and its error state", async ({ page }) => {
    await page.goto("/agents/");
    await expect(page.getByRole("heading", { level: 1, name: "Sign in to Agents" })).toBeVisible();
    await expectNoViolations(page, "signed out");
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.locator("#signin-email-error")).toBeVisible();
    await expectNoViolations(page, "sign-in with errors");
  });

  test("not authorized (member)", async ({ page }) => {
    await signIn(page, MEMBER);
    await expect(page.getByRole("heading", { level: 1, name: "This account can't use Agents" })).toBeVisible();
    await expectNoViolations(page, "not authorized");
  });

  test("signed in: agent list, chat, proposal card, review with diff, confirm dialog", async ({ page }) => {
    await signInAsOwner(page);
    await expect(page.locator("#agents-list article")).toHaveCount(18);
    await expectNoViolations(page, "agent list");

    await openChatWith(page, "qa-engineer");
    await expectNoViolations(page, "chat (empty)");
    await sendChat(page, "hello");
    await expect(page.locator(".bubble--agent .bubble__text")).toContainText("Mock reply");
    await proposeInChat(page);
    await expectNoViolations(page, "chat with proposal card");

    await page.getByRole("button", { name: "Review changes" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Review 1 change" })).toBeVisible();
    await expectNoViolations(page, "review with diff");

    await page.getByRole("button", { name: "Approve..." }).click();
    await expect(page.getByRole("dialog", { name: "Approve and publish?" })).toBeVisible();
    await expectNoViolations(page, "confirm dialog");
  });

  test("session-expired dialog", async ({ page }) => {
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    await page.evaluate(() => localStorage.clear());
    await sendChat(page, "hello");
    await expect(page.getByRole("dialog", { name: "Please sign in again" })).toBeVisible();
    await expectNoViolations(page, "session expired dialog");
  });
});
