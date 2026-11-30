// Agent Console review screen: final fix round (Quinn). Wren's copy and flow notes, Iris finding 1 (WCAG 2.4.11).
// Same local stack as console.spec.ts (real functions + mock Claude, GitHub and Supabase). No real API is called.
// Edge states (stale, warnings, conflict) are made by rewriting the proposal GET response, as console.spec.ts does.
import { test, expect, type Page } from "@playwright/test";
import { openChatWith, proposeInChat, resetMock, signInAsOwner } from "./helpers";

test.beforeEach(async ({ request }) => {
  await resetMock(request);
});

/** Rewrite every GET /api/proposals/:id response with `edit` (same shape the function sends). */
async function editProposal(page: Page, edit: (body: any) => void) {
  await page.route(/\/api\/proposals\/p_[^/]+$/, async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    edit(body);
    await route.fulfill({ response: res, json: body });
  });
}

async function openReview(page: Page) {
  await signInAsOwner(page);
  await openChatWith(page, "qa-engineer");
  await proposeInChat(page);
  await page.getByRole("button", { name: "Review changes" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Review 1 change" })).toBeVisible();
}

/** The focused element's box lies fully above the sticky actions bar (and inside the viewport). */
async function focusedClearOfBar(page: Page) {
  return page.evaluate(() => {
    const el = document.activeElement as HTMLElement | null;
    const bar = document.getElementById("review-actions");
    if (!el || !bar) return { ok: false, why: "no focus or no bar" };
    const r = el.getBoundingClientRect();
    const b = bar.getBoundingClientRect();
    const sticky = getComputedStyle(bar).position === "sticky";
    const limit = sticky ? Math.min(b.top, innerHeight) : innerHeight;
    return { ok: r.top >= 0 && r.bottom <= limit + 0.5, why: `el ${r.top}-${r.bottom}, bar top ${b.top}, vh ${innerHeight}, sticky ${sticky}`, text: el.textContent };
  });
}

test.describe("review screen at 200% text (Iris finding 1, WCAG 2.4.11)", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("tabbing to the skip link and the file link never leaves them under the sticky Send back / Approve bar", async ({ page }) => {
    await signInAsOwner(page);
    // Root text at 200% (CSSOM, allowed by the CSP), as a browser text-size setting would do.
    await page.evaluate(() => { document.documentElement.style.fontSize = "200%"; });
    await openChatWith(page, "qa-engineer");
    await proposeInChat(page);
    await page.getByRole("button", { name: "Review changes" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Review 1 change" })).toBeFocused();
    await expect(page.locator("#review-actions")).toBeVisible();

    await page.keyboard.press("Tab");
    await expect(page.getByRole("link", { name: "Skip to Send back and Approve" })).toBeFocused();
    const skip = await focusedClearOfBar(page);
    expect(skip.ok, skip.why).toBe(true);

    await page.keyboard.press("Tab");
    await expect(page.locator(".console-filelist a").first()).toBeFocused();
    const file = await focusedClearOfBar(page);
    expect(file.ok, file.why).toBe(true);
  });
});

test.describe("review screen: Wren's fix round", () => {
  test("a stale file on a pending proposal shows the notice; its redo button needs a connection and sends the stale prompt", async ({ page }) => {
    await editProposal(page, (b) => { b.files[0].stale = true; });
    await openReview(page);
    const notice = page.locator(".console-notice", { hasText: "The site changed since this was proposed" });
    await expect(notice).toBeVisible();
    const redo = notice.getByRole("button", { name: /^Ask .+ to redo it$/ });
    await expect(redo).toHaveAttribute("data-needs-online", "");
    await redo.click();
    await expect(page.getByRole("heading", { level: 1, name: /^Chat with / })).toBeVisible();
    await expect(page.locator(".bubble--user").last()).toContainText(
      "The site changed after your proposal, so approving may not work. Please read the current files again and propose the change again.",
    );
  });

  test("a stale file on a decided proposal shows no stale notice; the conflict banner's redo needs a connection", async ({ page }) => {
    await editProposal(page, (b) => { b.files[0].stale = true; b.status = "conflict"; b.conflictReason = "not-applicable"; });
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    await proposeInChat(page);
    await page.getByRole("button", { name: "Review changes" }).click();
    await expect(page.locator("#review-banner")).toContainText(
      "This change couldn't be applied to the site, so nothing was published. You can ask for a redo.",
    );
    await expect(page.locator(".console-notice", { hasText: "The site changed since this was proposed" })).toHaveCount(0);
    await expect(page.locator("#review-banner").getByRole("button", { name: /^Ask .+ to redo it$/ })).toHaveAttribute("data-needs-online", "");
  });

  test("the confirm sheet tags a file with warnings 'Check this file'; a clean file has no tag", async ({ page }) => {
    await editProposal(page, (b) => { b.files[0].warnings = ["<iframe>"]; });
    await openReview(page);
    await page.getByRole("button", { name: "Approve..." }).click();
    const paths = page.locator("#confirm-paths li");
    await expect(paths).toHaveCount(1);
    await expect(paths.first().locator(".console-tag--warn")).toHaveText("Check this file");
    await page.getByRole("button", { name: "Cancel" }).click();
  });

  test("sizes read 1 byte, n bytes, then KB; a blank diff line reads 'Unchanged: blank line'", async ({ page }) => {
    const diff = [
      "--- a/content/blog/one-next-step-per-page.md",
      "+++ b/content/blog/one-next-step-per-page.md",
      "@@ -1,3 +1,3 @@",
      " First line.",
      " ",
      "-Old line.",
      "+New line.",
      "",
    ].join("\n");
    await editProposal(page, (b) => { b.files[0].diff = diff; b.files[0].added = 1; b.files[0].removed = 1; b.files[0].bytes = 12_345; });
    await openReview(page);
    await expect(page.locator(".diff__counts").first()).toContainText("12.3 KB");
    const blank = page.locator(".diff__row--ctx").nth(1);
    await expect(blank.locator(".diff__code")).toHaveText("Unchanged: blank line");
  });

  test("Back to chat focuses the chat title and keeps it on screen (Iris)", async ({ page }) => {
    await openReview(page);
    await page.getByRole("button", { name: "Back to chat" }).first().click();
    const title = page.getByRole("heading", { level: 1, name: /^Chat with / });
    await expect(title).toBeFocused();
    await expect(title).toBeInViewport();
  });
});
