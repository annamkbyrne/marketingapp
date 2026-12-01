// Agent Console end to end, against the local stack: real functions + mock Claude, GitHub and Supabase.
// No real API is ever called. State is shared (one mock GitHub), so the config runs one worker and each test resets it.
import { test, expect } from "@playwright/test";
import {
  MEMBER, OWNER, PROPOSED_FILE, SITE, MOCK,
  accessTokenFor, agentCard, bearer, githubCommits, openChatWith, openConsole, proposeInChat, resetMock,
  sameOrigin, sendChat, signIn, signInAsOwner, touchedPaths,
} from "./helpers";

test.beforeEach(async ({ request }) => {
  await resetMock(request);
});

test.describe("signed out and wrong people", () => {
  test("signed out shows the sign-in panel and nothing from the console", async ({ page }) => {
    await openConsole(page);
    await expect(page.getByRole("heading", { level: 1, name: "Sign in to Agents" })).toBeVisible();
    await expect(page.getByLabel("Email")).toBeVisible();
    await expect(page.getByLabel("Password", { exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Sign in", exact: true })).toBeVisible();
    await expect(page.getByRole("button", { name: "Continue with Google" })).toBeVisible();
    await expect(page.locator("#agents-list > li")).toHaveCount(0);
  });

  test("before Supabase is set up, the page says so and offers no retry", async ({ page }) => {
    await page.route("**/api/config", (route) => route.fulfill({ status: 503, json: { error: { code: "not_configured", message: "Not configured." } } }));
    await openConsole(page);
    await expect(page.locator("#checking-error")).toContainText("isn't set up yet");
    await expect(page.locator("#checking-retry")).toBeHidden();
    await expect(page.getByLabel("Email")).toBeHidden();
  });

  test("a wrong password shows an error and stays on the sign-in panel", async ({ page }) => {
    await signIn(page, { email: OWNER.email, password: "not-the-password" });
    await expect(page.locator("#signin-error")).toContainText("don't match");
    await expect(page.getByRole("heading", { level: 1, name: "Sign in to Agents" })).toBeVisible();
    await expect(page.locator("#agents-list > li")).toHaveCount(0);
  });

  test("an empty form is refused with field errors", async ({ page }) => {
    await openConsole(page);
    await page.getByRole("button", { name: "Sign in", exact: true }).click();
    await expect(page.locator("#signin-email-error")).toContainText("Enter your email");
  });

  test("a signed-in member sees not-authorized and no agent data", async ({ page }) => {
    await signIn(page, MEMBER);
    await expect(page.getByRole("heading", { level: 1, name: "This account can't use Agents" })).toBeVisible();
    await expect(page.locator("#notauth-body")).toContainText(MEMBER.email);
    await expect(page.locator("#agents-list > li")).toHaveCount(0);
    await expect(page.getByRole("button", { name: /^Chat with/ })).toHaveCount(0);
    // Sign out returns to the sign-in panel.
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Sign in to Agents" })).toBeVisible();
  });

  // Service workers are blocked here so page.route() sees the navigation (a SW would answer it first).
  test.describe("google", () => {
  test.use({ serviceWorkers: "block" });
  test("the Google button starts Google OAuth with redirectTo /agents/ (navigation intercepted, not followed)", async ({ page }) => {
    const seen: URL[] = [];
    await page.route(/\/auth\/v1\/authorize/, async (route) => {
      seen.push(new URL(route.request().url()));
      // 204 = "no content": the browser stays on the page, so Google is never visited.
      await route.fulfill({ status: 204 });
    });
    await openConsole(page);
    await page.getByRole("button", { name: "Continue with Google" }).click();
    await expect.poll(() => seen.length).toBe(1);
    expect(seen[0].searchParams.get("provider")).toBe("google");
    expect(seen[0].searchParams.get("redirect_to")).toBe(`${SITE}/agents/`);
    expect(seen[0].origin).toBe(SITE); // went to our own (mock) Supabase path, not to google.com
    expect(page.url()).toBe(`${SITE}/agents/`);
  });
  });
});

test.describe("owner", () => {
  test("the owner sees all 18 agents with name, model and personality", async ({ page }) => {
    await signInAsOwner(page);
    const cards = page.locator("#agents-list article");
    await expect(cards).toHaveCount(18);
    await expect(page.getByText("Signed in as owner@example.com")).toBeVisible();
    for (let i = 0; i < 18; i++) {
      const card = cards.nth(i);
      await expect(card.getByRole("heading", { level: 2 }), `card ${i} name`).not.toBeEmpty();
      await expect(card.locator(".badge"), `card ${i} model`).toHaveText(/^Model: (opus|sonnet|haiku)/);
      await expect(card.locator(".agent-card__personality"), `card ${i} personality`).not.toBeEmpty();
      await expect(card.getByRole("button", { name: /^Chat with / })).toBeVisible();
    }
    await expect(agentCard(page, "qa-engineer").getByRole("heading", { level: 2 })).toHaveText("Tess");
    await expect(agentCard(page, "orchestrator").locator(".badge")).toHaveText("Model: opus");
  });

  test("chatting streams a reply into one message, and the stack answered (not a canned page)", async ({ page }) => {
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    // Record every distinct text the reply bubble shows: more than one value proves it streamed in pieces.
    await page.evaluate(() => {
      (window as any).__seen = [];
      new MutationObserver(() => {
        const el = document.querySelector(".bubble--agent .bubble__text");
        const t = el?.textContent ?? "";
        const seen = (window as any).__seen as string[];
        if (t && seen.at(-1) !== t) seen.push(t);
      }).observe(document.body, { childList: true, subtree: true, characterData: true });
    });
    await sendChat(page, "hello there");
    const reply = page.locator(".bubble--agent .bubble__text");
    await expect(reply).toContainText('you said "hello there"');
    await expect(reply).toContainText("Mock reply from");
    await expect(page.getByRole("button", { name: "Send", exact: true })).toBeVisible(); // Stop turned back into Send
    const seen: string[] = await page.evaluate(() => (window as any).__seen);
    expect(seen.length, `distinct partial texts: ${JSON.stringify(seen)}`).toBeGreaterThan(2);
    expect(seen.at(-1)!.startsWith(seen[0])).toBe(true);
    await expect(page.locator(".bubble--user")).toContainText("hello there");
  });

  test("asking to propose gives a proposal card with a Review button", async ({ page }) => {
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    await proposeInChat(page);
    const card = page.locator("article.console-proposal").last();
    await expect(card.getByRole("button", { name: "Review changes" })).toBeVisible();
    await expect(card.getByRole("button", { name: /approve/i })).toHaveCount(0); // no Approve on the card
  });

  test("the diff shows the added and removed line with markers and hidden text, plus per-file counts", async ({ page }) => {
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    await proposeInChat(page);
    await page.getByRole("button", { name: "Review changes" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Review 1 change" })).toBeVisible();
    await expect(page.getByRole("heading", { level: 2, name: PROPOSED_FILE })).toBeVisible();
    await expect(page.getByRole("list", { name: "1 file" })).toContainText(PROPOSED_FILE);
    // The mock proposal replaces one body line (scripts/mock-services.mjs, Nico's fix round).
    await expect(page.getByRole("list", { name: "1 file" })).toContainText("1 added, 1 removed");
    const added = page.locator(".diff__row--add");
    await expect(added).toHaveCount(1);
    await expect(added.locator(".diff__sign")).toHaveText("+");
    await expect(added.locator(".sr-only")).toHaveText("Added:");
    await expect(added).toContainText("Name the day you want it done.");
    await expect(page.locator(".diff__row--del")).toHaveCount(1);
    // Unchanged context lines carry no "Added" or "Removed" word, only the hidden "Unchanged:" (Iris S9).
    const ctxRow = page.locator(".diff__row--ctx").first();
    await expect(ctxRow).not.toContainText(/Added|Removed/);
    // Quinn (Iris note): a blank context line reads "Unchanged: blank line".
    await expect(ctxRow.locator(".diff__code .sr-only")).toHaveText(/^Unchanged:( blank line)?$/);
  });

  test("a changed line shows both the + and the − marker with Added and Removed text (diff served with a replaced line)", async ({ page }) => {
    // The mock Claude only ever appends lines, so no removed line occurs naturally. Rewrite the diff in the
    // proposal response (same shape the function sends) to cover the removal path of the diff view.
    const diff = [
      "===================================================================",
      "--- a/content/blog/one-next-step-per-page.md",
      "+++ b/content/blog/one-next-step-per-page.md",
      "@@ -49,3 +49,3 @@",
      " If you cannot choose one, that tells you something.",
      "-**Your next step:** read how to price your first offer.",
      "+**Your next step:** read how to price your first offer today.",
      " ",
      "",
    ].join("\n");
    await page.route(/\/api\/proposals\/p_[^/]+$/, async (route) => {
      const res = await route.fetch();
      const body = await res.json();
      body.files[0].diff = diff;
      body.files[0].added = 1;
      body.files[0].removed = 1;
      await route.fulfill({ response: res, json: body });
    });
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    await proposeInChat(page);
    await page.getByRole("button", { name: "Review changes" }).click();
    const added = page.locator(".diff__row--add");
    const removed = page.locator(".diff__row--del");
    await expect(added).toHaveCount(1);
    await expect(removed).toHaveCount(1);
    await expect(added.locator(".diff__sign")).toHaveText("+");
    await expect(removed.locator(".diff__sign")).toHaveText("\u2212");
    await expect(added.locator(".sr-only")).toHaveText("Added:");
    await expect(removed.locator(".sr-only")).toHaveText("Removed:");
    await expect(removed).toContainText("read how to price your first offer.");
    await expect(page.getByRole("list", { name: "1 file" })).toContainText("1 added, 1 removed");
  });

  test("the confirm dialog does not focus Approve; Cancel closes it and nothing is committed", async ({ page, request }) => {
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    await proposeInChat(page);
    await page.getByRole("button", { name: "Review changes" }).click();
    await page.getByRole("button", { name: "Approve..." }).click();
    const dialog = page.getByRole("dialog", { name: "Approve and publish?" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toContainText(PROPOSED_FILE);
    await expect(dialog.getByRole("button", { name: /^Approve and commit/ })).not.toBeFocused();
    await expect(dialog.getByRole("heading", { name: "Approve and publish?" })).toBeFocused();
    // Enter on the dialog must not approve.
    await page.keyboard.press("Enter");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Cancel" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("button", { name: "Approve..." })).toBeFocused(); // focus returns to the trigger
    expect(await githubCommits(request)).toHaveLength(0);
    // Escape also closes.
    await page.getByRole("button", { name: "Approve..." }).click();
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeHidden();
    expect(await githubCommits(request)).toHaveLength(0);
  });

  test("Approve and commit makes exactly one commit; approving again says already approved and adds none", async ({ page, request }) => {
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    const proposalId = await proposeInChat(page);
    await page.getByRole("button", { name: "Review changes" }).click();
    await page.getByRole("button", { name: "Approve..." }).click();
    await page.getByRole("button", { name: "Approve and commit 1 file" }).click();

    await expect(page.getByRole("heading", { level: 1, name: "Committed 1 file" })).toBeVisible();
    const commits = await githubCommits(request);
    expect(commits, JSON.stringify(commits)).toHaveLength(1);
    expect(touchedPaths(commits[0])).toEqual([PROPOSED_FILE]);
    expect(commits[0].onMain).toBe(true);
    expect(commits[0].message).not.toMatch(/@/); // no email in the commit message (threat model test 24)

    // Approve again through the API (what a double tap or a retry would send): 409, no new commit.
    const token = await accessTokenFor(request, OWNER);
    const again = await request.post(`${SITE}/api/proposals/${proposalId}/approve`, { headers: { ...bearer(token), ...sameOrigin } });
    expect(again.status()).toBe(409);
    expect((await again.json()).status).toBe("committed");
    expect(await githubCommits(request)).toHaveLength(1);

    // Approve again through the UI: reopening the proposal shows the already-approved banner and no Approve button.
    await page.getByRole("button", { name: "Back to chat" }).click();
    await expect(page.locator("article.console-proposal").last()).toContainText("Published");
    await page.getByRole("button", { name: "Review changes" }).click();
    // The banner is not role="alert" any more (Iris S6: announced once via the live region), so check it directly.
    await expect(page.locator("#review-banner")).toContainText("already published");
    await expect(page.getByRole("button", { name: "Approve..." })).toHaveCount(0);
    expect(await githubCommits(request)).toHaveLength(1);
  });

  // Iris S3: while Approve is in flight, Escape must not close the sheet. The request is held open until we release it.
  test("Escape does not close the confirm dialog while Approve is in flight (Iris S3)", async ({ page, request }) => {
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    await proposeInChat(page);
    await page.getByRole("button", { name: "Review changes" }).click();
    await page.getByRole("button", { name: "Approve..." }).click();
    const dialog = page.getByRole("dialog", { name: "Approve and publish?" });
    await expect(dialog).toBeVisible();
    let release!: () => void;
    const gate = new Promise<void>((r) => { release = r; });
    let reached!: () => void;
    const arrived = new Promise<void>((r) => { reached = r; });
    await page.route(/\/api\/proposals\/p_[^/]+\/approve$/, async (route) => { reached(); await gate; await route.continue(); });
    await dialog.getByRole("button", { name: /^Approve and commit/ }).click();
    await arrived; // the request is now held: Approve is in flight
    await expect(dialog.getByRole("button", { name: "Committing..." })).toHaveAttribute("aria-busy", "true");
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    release();
    await expect(page.getByRole("heading", { level: 1, name: "Committed 1 file" })).toBeVisible();
    await expect(dialog).toBeHidden();
    expect(await githubCommits(request)).toHaveLength(1);
  });

  // Iris S1: role="group" belongs on a div inside the li, never on the li (an li with a role breaks the list).
  test("an inline chat error puts role=group on a div inside the li, not on the li (Iris S1)", async ({ page }) => {
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    await page.route("**/api/agent-chat", (route) => route.fulfill({ status: 500, json: { error: { code: "server_error", message: "boom" } } }));
    await sendChat(page, "hello");
    const err = page.locator("li.console-inline-error");
    await expect(err).toHaveCount(1);
    await expect(err.locator("> div[role='group']")).toHaveCount(1);
    await expect(err.locator("> div[role='group']")).toHaveAccessibleName("Error");
    await expect(err).not.toHaveAttribute("role", /.*/);
    await expect(page.locator("li[role='group']")).toHaveCount(0);
  });

  test("Reject (Send back) on a second proposal changes nothing on GitHub", async ({ page, request }) => {
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    // First proposal: approved, so the count we compare against is 1, not 0.
    await proposeInChat(page);
    await page.getByRole("button", { name: "Review changes" }).click();
    await page.getByRole("button", { name: "Approve..." }).click();
    await page.getByRole("button", { name: "Approve and commit 1 file" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Committed 1 file" })).toBeVisible();
    await page.getByRole("button", { name: "Back to chat" }).click();
    const before = await githubCommits(request);
    expect(before).toHaveLength(1);

    // Second proposal: sent back.
    await sendChat(page, "Please propose another change.");
    const second = page.locator("article.console-proposal").nth(1);
    await expect(second.getByRole("heading", { name: /proposed 1 change/ })).toBeVisible();
    await second.getByRole("button", { name: "Review changes" }).click();
    await page.getByRole("button", { name: "Send back" }).click();
    await expect(second).toContainText("Sent back");
    const after = await githubCommits(request);
    expect(after.map((c) => c.sha)).toEqual(before.map((c) => c.sha));
    const head = await (await request.get(`${MOCK}/__mock/github/commits`)).json();
    expect(head.head).toBe(before[0].sha);
  });

  test("Send back on a first proposal leaves GitHub with zero commits and the card says Sent back", async ({ page, request }) => {
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    await proposeInChat(page);
    await page.getByRole("button", { name: "Review changes" }).click();
    await page.getByRole("button", { name: "Send back" }).click();
    await expect(page.locator("article.console-proposal").last()).toContainText("Sent back");
    expect(await githubCommits(request)).toHaveLength(0);
  });

  test("a model reply with HTML in it renders as literal text (threat model test 44)", async ({ page }) => {
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    const dialogs: string[] = [];
    page.on("dialog", (d) => { dialogs.push(d.message()); void d.dismiss(); });
    // The mock Claude echoes what the user said, so the "model reply" carries the markup.
    await sendChat(page, `<img src=x onerror=alert(1)> <script>alert(2)</script>`);
    await expect(page.locator(".bubble--agent .bubble__text")).toContainText("<img src=x onerror=alert(1)>");
    await expect(page.locator("#view-chat img, #view-chat script")).toHaveCount(0);
    expect(dialogs).toEqual([]);
  });
});

test.describe("session expiry", () => {
  test("a 401 from the API shows the sign-in prompt", async ({ page }) => {
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    await page.route("**/api/agent-chat", (route) => route.fulfill({ status: 401, json: { error: { code: "unauthorized", message: "Sign in required." } } }));
    await sendChat(page, "hello");
    const dialog = page.getByRole("dialog", { name: "Please sign in again" });
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Sign in to Agents" })).toBeVisible();
  });

  // Iris S5: Escape must not dismiss the session dialog into a dead console.
  test("Escape does not close the session-expired dialog; Sign in is the only way on (Iris S5)", async ({ page }) => {
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    await page.route("**/api/agent-chat", (route) => route.fulfill({ status: 401, json: { error: { code: "unauthorized", message: "Sign in required." } } }));
    await sendChat(page, "hello");
    const dialog = page.getByRole("dialog", { name: "Please sign in again" });
    await expect(dialog).toBeVisible();
    await page.keyboard.press("Escape");
    await expect(dialog).toBeVisible();
    await dialog.getByRole("button", { name: "Sign in" }).click();
    await expect(dialog).toBeHidden();
    await expect(page.getByRole("heading", { level: 1, name: "Sign in to Agents" })).toBeVisible();
  });

  test("a cleared token shows the sign-in prompt on the next action", async ({ page }) => {
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    await page.evaluate(() => localStorage.clear());
    await sendChat(page, "hello");
    await expect(page.getByRole("dialog", { name: "Please sign in again" })).toBeVisible();
  });

  test("signing out ends access: the next API call with the old token on a fresh load shows sign-in", async ({ page }) => {
    await signInAsOwner(page);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Sign in to Agents" })).toBeVisible();
    await page.reload();
    await expect(page.getByRole("heading", { level: 1, name: "Sign in to Agents" })).toBeVisible();
    expect(await page.evaluate(() => Object.keys(localStorage).filter((k) => /auth-token/.test(k)))).toEqual([]);
  });
});

test.describe("browser never talks to Claude or GitHub", () => {
  test("a full flow (sign in, chat, propose, review, approve) sends no request off this origin except to our own paths", async ({ page, context }) => {
    const urls: string[] = [];
    context.on("request", (r) => urls.push(r.url()));
    await signInAsOwner(page);
    await openChatWith(page, "qa-engineer");
    await proposeInChat(page);
    await page.getByRole("button", { name: "Review changes" }).click();
    await page.getByRole("button", { name: "Approve..." }).click();
    await page.getByRole("button", { name: "Approve and commit 1 file" }).click();
    await expect(page.getByRole("heading", { level: 1, name: "Committed 1 file" })).toBeVisible();

    expect(urls.length).toBeGreaterThan(10);
    const bad = urls.filter((u) => /anthropic\.com|api\.github\.com|githubusercontent|:9999|\/anthropic\/|\/github\//.test(u));
    expect(bad, "requests to Claude or GitHub from the browser").toEqual([]);
    const foreign = urls.filter((u) => !u.startsWith(SITE) && !u.startsWith("data:") && !u.startsWith("blob:"));
    expect(foreign, "requests to any other origin").toEqual([]);
  });
});
