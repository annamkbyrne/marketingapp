// Worked example: testing the console without real Claude/GitHub calls.
// 1) Block service workers so page.route() sees every request (playwright.dev/docs/network).
// 2) Serve a recorded SSE body for /api/agent-chat; assert the request the page sent.
import { test, expect } from "@playwright/test";

test.use({ serviceWorkers: "block" });

const recorded = [
  ["text", "Drafted the post. "],
  ["proposal", { id: "p_123" }],
  ["text", "Review it when you're ready."],
  ["done", {}],
].map(([e, d]) => `event: ${e}\ndata: ${JSON.stringify(d)}\n\n`).join("");

test("chat request is a same-origin POST and the recorded stream renders", async ({ page }) => {
  const requests = [];
  await page.route("**/api/agent-chat", async (route) => {
    requests.push({ method: route.request().method(), body: route.request().postDataJSON() });
    await route.fulfill({ status: 200, contentType: "text/event-stream", body: recorded });
  });
  // Reuse the accessible chat page as the UI under test.
  await page.goto("/accessibility-specialist/examples/accessible-chat.html");
  await page.getByLabel("Message").fill("Write a post about pricing");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.getByRole("listitem").last()).toHaveText("content-editor: Drafted the post. Review it when you're ready.");
  expect(requests).toEqual([{ method: "POST", body: { text: "Write a post about pricing" } }]);
});

test("no request ever goes to Claude or GitHub from the browser", async ({ page }) => {
  const external = [];
  page.on("request", (r) => { if (/anthropic\.com|api\.github\.com/.test(r.url())) external.push(r.url()); });
  await page.route("**/api/agent-chat", (route) => route.fulfill({ status: 200, contentType: "text/event-stream", body: recorded }));
  await page.goto("/accessibility-specialist/examples/accessible-chat.html");
  await page.getByLabel("Message").fill("hi");
  await page.getByRole("button", { name: "Send" }).click();
  await expect(page.locator("#status")).toHaveText("Reply complete.");
  expect(external).toEqual([]);
});
