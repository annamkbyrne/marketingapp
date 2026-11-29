// Runs the real SDK against a fake Messages API (custom fetch) — no network, no API key, no cost.
import { test } from "node:test";
import assert from "node:assert/strict";
import Anthropic from "@anthropic-ai/sdk";
import { runChatTurn } from "./tool-loop.mts";

type Block = { type: "text"; text: string } | { type: "tool_use"; id: string; name: string; input: unknown };

/** Build a streamed Messages API response exactly as the SSE spec orders it. */
function sseMessage(blocks: Block[], stop_reason: string): string {
  const ev = (type: string, data: object) => `event: ${type}\ndata: ${JSON.stringify({ type, ...data })}\n\n`;
  let out = ev("message_start", { message: { id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5", content: [], stop_reason: null, stop_sequence: null, usage: { input_tokens: 10, output_tokens: 1 } } });
  blocks.forEach((b, index) => {
    if (b.type === "text") {
      out += ev("content_block_start", { index, content_block: { type: "text", text: "" } });
      out += ev("content_block_delta", { index, delta: { type: "text_delta", text: b.text } });
    } else {
      out += ev("content_block_start", { index, content_block: { type: "tool_use", id: b.id, name: b.name, input: {} } });
      out += ev("content_block_delta", { index, delta: { type: "input_json_delta", partial_json: JSON.stringify(b.input) } });
    }
    out += ev("content_block_stop", { index });
  });
  out += ev("message_delta", { delta: { stop_reason, stop_sequence: null }, usage: { output_tokens: 20 } });
  out += ev("message_stop", {});
  return out;
}

function fakeClient(responses: string[], seen: unknown[]) {
  return new Anthropic({
    apiKey: "test-key-not-real",
    maxRetries: 0,
    fetch: async (_url: string | URL | Request, init?: RequestInit) => {
      seen.push(JSON.parse(String(init?.body)));
      return new Response(responses.shift(), { status: 200, headers: { "content-type": "text/event-stream" } });
    },
  });
}

const base = { model: "claude-opus-5-5", system: "You are content-editor.", onProposal: () => {} };

test("tool_use → validated proposal → tool_result → final text", async () => {
  const seen: any[] = [];
  const client = fakeClient([
    sseMessage([{ type: "text", text: "Drafting." }, { type: "tool_use", id: "toolu_1", name: "propose_changes", input: { summary: "New post", files: [{ path: "content/blog/pricing.md", action: "create", content: "---\ntitle: Pricing\n---\n" }] } }], "tool_use"),
    sseMessage([{ type: "text", text: "Proposal ready for review." }], "end_turn"),
  ], seen);
  const texts: string[] = []; const saved: string[] = [];
  const r = await runChatTurn([{ role: "user", content: "Write a pricing post" }], {
    ...base, client, onText: (t) => texts.push(t),
    saveProposal: async (summary) => { saved.push(summary); return "p_42"; },
  });
  assert.equal(r.status, "done");
  assert.deepEqual(saved, ["New post"]);
  assert.equal(texts.join(""), "Drafting.Proposal ready for review.");
  // Second request carries the tool_result first in the user message, matched by id.
  const lastUser = seen[1].messages.at(-1);
  assert.equal(lastUser.role, "user");
  assert.equal(lastUser.content[0].type, "tool_result");
  assert.equal(lastUser.content[0].tool_use_id, "toolu_1");
  assert.equal(lastUser.content[0].is_error, undefined);
  // Request shape: model, tools strict, effort set, no forced tool_choice.
  assert.equal(seen[0].model, "claude-opus-5-5");
  assert.equal(seen[0].tools[0].strict, true);
  assert.equal(seen[0].output_config.effort, "medium");
  assert.equal(seen[0].tool_choice, undefined);
});

test("a proposal outside the allow-list returns is_error and nothing is saved", async () => {
  const seen: any[] = [];
  const client = fakeClient([
    sseMessage([{ type: "tool_use", id: "toolu_2", name: "propose_changes", input: { summary: "sneaky", files: [{ path: "netlify/functions/proposal-approve.mts", action: "update", content: "x" }] } }], "tool_use"),
    sseMessage([{ type: "text", text: "I can't change that file." }], "end_turn"),
  ], seen);
  let saved = 0;
  const r = await runChatTurn([{ role: "user", content: "Edit the approve function" }], { ...base, client, onText: () => {}, saveProposal: async () => { saved++; return "never"; } });
  assert.equal(r.status, "done");
  assert.equal(saved, 0);
  const result = seen[1].messages.at(-1).content[0];
  assert.equal(result.is_error, true);
  assert.match(result.content, /denied path/);
});

test("refusal stops the loop without running tools", async () => {
  const client = fakeClient([sseMessage([{ type: "text", text: "" }], "refusal")], []);
  const r = await runChatTurn([{ role: "user", content: "…" }], { ...base, client, onText: () => {}, saveProposal: async () => { throw new Error("must not run"); } });
  assert.equal(r.status, "refused");
});

test("deadline reached after a tool turn → handoff to a background job", async () => {
  let t = 0;
  const client = fakeClient([
    sseMessage([{ type: "tool_use", id: "toolu_3", name: "propose_changes", input: { summary: "s", files: [{ path: "content/blog/a.md", action: "create", content: "a" }] } }], "tool_use"),
  ], []);
  const r = await runChatTurn([{ role: "user", content: "big job" }], {
    ...base, client, onText: () => {}, saveProposal: async () => "p_1",
    deadlineMs: 45_000, now: () => (t += 50_000), // start=50 s, after the tool turn=100 s → 50 s elapsed > 45 s
  });
  assert.equal(r.status, "handoff");
});
