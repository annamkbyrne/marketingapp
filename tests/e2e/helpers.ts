// Shared helpers for the e2e suite (owner: qa-engineer / Tess).
// The stack is `npm run dev:local`: site + functions on PORT (8888), mock Claude/GitHub/Supabase on MOCK_PORT (9999).
import { expect, type APIRequestContext, type Page } from "@playwright/test";
import fs from "node:fs";
import path from "node:path";

export const SITE_PORT = Number(process.env.PORT || 8888);
export const MOCK_PORT = Number(process.env.MOCK_PORT || 9999);
export const SITE = `http://localhost:${SITE_PORT}`;
export const MOCK = `http://localhost:${MOCK_PORT}`;

export const OWNER = { email: "owner@example.com", password: "correct-horse-battery-staple" };
export const MEMBER = { email: "member@example.com", password: "correct-horse-battery-staple" };
export const PROPOSED_FILE = "content/blog/one-next-step-per-page.md";

/** Every public page, derived from the content folder so a new item is covered without editing this list. */
export function contentSlugs(): string[] {
  const root = path.resolve("content");
  const slugs: string[] = [];
  for (const dir of fs.readdirSync(root)) {
    if (dir.startsWith("_")) continue;
    for (const f of fs.readdirSync(path.join(root, dir))) if (f.endsWith(".md")) slugs.push(f.replace(/\.md$/, ""));
  }
  return slugs.sort();
}

export const STATIC_ROUTES = ["/", "/library/", "/how-it-works/", "/resources/", "/guide/", "/offline/"];
export const PUBLIC_ROUTES = [...STATIC_ROUTES, ...contentSlugs().map((s) => `/library/${s}/`)];

// ---------------------------------------------------------------- mock services

export async function resetMock(request: APIRequestContext) {
  const res = await request.post(`${MOCK}/__mock/reset`);
  expect(res.ok(), "POST /__mock/reset").toBe(true);
}

export type MockCommit = { sha: string; message: string; files: { added: string[]; modified: string[]; removed: string[] } | string[]; onMain: boolean };
export async function githubCommits(request: APIRequestContext): Promise<MockCommit[]> {
  const res = await request.get(`${MOCK}/__mock/github/commits`);
  expect(res.ok(), "GET /__mock/github/commits").toBe(true);
  return (await res.json()).commits;
}
/** All paths touched by a mock commit, whatever the files shape is. */
export function touchedPaths(c: MockCommit): string[] {
  const f = c.files;
  return Array.isArray(f) ? f.map((x: any) => (typeof x === "string" ? x : x.path)) : [...f.added, ...f.modified, ...f.removed];
}

/** Sign in through the mock Supabase (proxied by the local server) and return the access token. API-only. */
export async function accessTokenFor(request: APIRequestContext, who: { email: string; password: string }): Promise<string> {
  const res = await request.post(`${SITE}/supabase/auth/v1/token?grant_type=password`, {
    headers: { apikey: "test-anon-key", "content-type": "application/json" },
    data: { email: who.email, password: who.password },
  });
  expect(res.status(), "mock sign-in").toBe(200);
  return (await res.json()).access_token as string;
}

export const bearer = (token: string) => ({ authorization: `Bearer ${token}` });
export const sameOrigin = { origin: SITE };

/** Ask the real function (backed by the mock Claude) for a proposal; returns its id. Never touches real APIs. */
export async function createProposalViaApi(request: APIRequestContext, token: string): Promise<string> {
  const res = await request.post(`${SITE}/api/agent-chat`, {
    headers: { ...bearer(token), ...sameOrigin, "content-type": "application/json" },
    data: { agentId: "qa-engineer", messages: [{ role: "user", content: "Please propose a change." }] },
  });
  expect(res.status(), "agent-chat").toBe(200);
  const text = await res.text();
  const m = /event: proposal\s*\ndata: (.+)/.exec(text);
  expect(m, `a proposal event in the SSE stream:\n${text.slice(0, 500)}`).not.toBeNull();
  return JSON.parse(m![1]).id as string;
}

// ---------------------------------------------------------------- console UI

export async function openConsole(page: Page) {
  await page.goto("/agents/");
}

export async function signIn(page: Page, who: { email: string; password: string } = OWNER) {
  await openConsole(page);
  await expect(page.getByRole("heading", { level: 1, name: "Sign in to Agents" })).toBeVisible();
  await page.getByLabel("Email").fill(who.email);
  await page.getByLabel("Password", { exact: true }).fill(who.password);
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
}

export async function signInAsOwner(page: Page) {
  await signIn(page, OWNER);
  await expect(page.getByRole("heading", { level: 1, name: "Agents" })).toBeVisible();
  await expect(page.locator("#agents-list > li").first()).toBeVisible();
}

/** The agent card whose Id line is `id` (for example "qa-engineer"). */
export function agentCard(page: Page, id: string) {
  return page.locator("#agents-list article", { has: page.locator("code", { hasText: new RegExp(`^${id}$`) }) });
}

export async function openChatWith(page: Page, id = "qa-engineer") {
  await agentCard(page, id).getByRole("button", { name: /^Chat with / }).click();
  await expect(page.getByRole("heading", { level: 1, name: /^Chat with / })).toBeVisible();
}

export async function sendChat(page: Page, text: string) {
  await page.getByRole("textbox", { name: /^Message to / }).fill(text);
  await page.getByRole("button", { name: "Send", exact: true }).click();
}

/** Sign in, open qa-engineer, ask for a proposal, and wait for the proposal card. Returns the proposal id. */
export async function proposeInChat(page: Page): Promise<string> {
  await sendChat(page, "Please propose a change to the blog post.");
  const card = page.locator("article.console-proposal").last();
  await expect(card.getByRole("heading", { name: /proposed 1 change/ })).toBeVisible();
  const headingId = await card.getByRole("heading").getAttribute("id");
  return headingId!.replace(/^card-/, "");
}
