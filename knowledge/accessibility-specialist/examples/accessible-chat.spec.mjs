// Proves the streaming chat pattern: live regions exist up front, streamed text is not a live region,
// status announces start and finish only, errors use role=alert, and axe finds no WCAG 2.2 A/AA issues.
import { test, expect } from "@playwright/test";
import AxeBuilder from "@axe-core/playwright";

const PAGE = "/accessibility-specialist/examples/accessible-chat.html";
const sse = (events) => events.map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join("");

test("live regions are present before any update, and the message list is not live", async ({ page }) => {
  await page.goto(PAGE);
  await expect(page.locator("#status")).toHaveAttribute("role", "status");
  await expect(page.locator("#status")).toHaveAttribute("aria-live", "polite");
  await expect(page.locator("#error")).toHaveAttribute("role", "alert");
  await expect(page.locator("#error")).not.toHaveAttribute("aria-live", /.*/); // VoiceOver double-speaks alert + aria-live
  await expect(page.getByRole("list", { name: "Conversation" })).not.toHaveAttribute("aria-live", /.*/);
});

test("streams a reply, then announces completion once", async ({ page }) => {
  await page.route("**/api/agent-chat", (route) => route.fulfill({
    status: 200, contentType: "text/event-stream",
    body: sse([["text", "Here's a draft "], ["text", "for your pricing post."], ["done", {}]]),
  }));
  await page.goto(PAGE);
  await page.getByLabel("Message").fill("Draft a pricing post");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("list", { name: "Conversation" }).getByRole("listitem").last())
    .toHaveText("content-editor: Here's a draft for your pricing post.");
  await expect(page.locator("#status")).toHaveText("Reply complete.");
});

test("model text is rendered as text, never as HTML", async ({ page }) => {
  await page.route("**/api/agent-chat", (route) => route.fulfill({ status: 200, contentType: "text/event-stream", body: sse([["text", "<img src=x onerror=alert(1)>"], ["done", {}]]) }));
  await page.goto(PAGE);
  await page.getByLabel("Message").fill("hi");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator("#messages img")).toHaveCount(0);
  await expect(page.getByRole("listitem").last()).toContainText("<img src=x onerror=alert(1)>");
});

test("no automatically detectable WCAG 2.2 A/AA violations (idle and after a reply)", async ({ page }) => {
  await page.route("**/api/agent-chat", (route) => route.fulfill({ status: 200, contentType: "text/event-stream", body: sse([["text", "Done."], ["done", {}]]) }));
  await page.goto(PAGE);
  const scan = () => new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"]).analyze();
  expect((await scan()).violations).toEqual([]);
  await page.getByLabel("Message").fill("hi");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator("#status")).toHaveText("Reply complete.");
  expect((await scan()).violations).toEqual([]);
});
