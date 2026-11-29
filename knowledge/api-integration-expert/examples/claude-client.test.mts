import { test } from "node:test";
import assert from "node:assert/strict";
import Anthropic from "@anthropic-ai/sdk";
import { resolveModel, toSafeError, makeClient } from "./claude-client.mts";

test("model allow-list", () => {
  assert.equal(resolveModel("opus"), "claude-opus-5-5");
  assert.equal(resolveModel(undefined), "claude-opus-5-5");
  assert.equal(resolveModel("sonnet"), "claude-sonnet-5-5");
  assert.equal(resolveModel("haiku"), "claude-haiku-5-5");
  assert.throws(() => resolveModel("claude-some-expensive-model"));
});

function errorFetch(status: number, type: string, headers: Record<string, string> = {}) {
  let calls = 0;
  const fn = (async () => {
    calls++;
    return new Response(JSON.stringify({ type: "error", error: { type, message: "x" }, request_id: "req_test" }), {
      status, headers: { "content-type": "application/json", "request-id": "req_test", ...headers },
    });
  }) as unknown as typeof fetch;
  return { fn, calls: () => calls };
}

test("429 maps to a retryable, user-safe error with the request id", async () => {
  const f = errorFetch(429, "rate_limit_error", { "retry-after": "0" });
  const client = makeClient(f.fn).withOptions({ maxRetries: 0 });
  const err = await client.messages.create({ model: "claude-opus-5-5", max_tokens: 10, messages: [{ role: "user", content: "hi" }] }).catch((e) => e);
  assert.ok(err instanceof Anthropic.RateLimitError);
  const safe = toSafeError(err);
  assert.equal(safe.status, 429);
  assert.equal(safe.retryable, true);
  assert.equal(safe.requestId, "req_test");
  assert.ok(!safe.userMessage.includes("rate_limit_error"));
});

test("401 is not retryable and never echoes the key", async () => {
  const f = errorFetch(401, "authentication_error");
  const err = await makeClient(f.fn).messages.create({ model: "claude-opus-5-5", max_tokens: 10, messages: [{ role: "user", content: "hi" }] }).catch((e) => e);
  assert.ok(err instanceof Anthropic.AuthenticationError);
  assert.equal(f.calls(), 1, "SDK does not retry 401");
  const safe = toSafeError(err);
  assert.equal(safe.retryable, false);
  assert.ok(!JSON.stringify(safe).includes("test-key"));
});

test("SDK retries a 529 overloaded error by itself, then succeeds (no second retry layer needed)", async () => {
  let n = 0;
  const fn = (async () => {
    n++;
    if (n === 1) return new Response(JSON.stringify({ type: "error", error: { type: "overloaded_error", message: "busy" } }), { status: 529, headers: { "content-type": "application/json", "retry-after": "0" } });
    return new Response(JSON.stringify({ id: "msg_1", type: "message", role: "assistant", model: "claude-opus-5-5", content: [{ type: "text", text: "ok" }], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200, headers: { "content-type": "application/json" } });
  }) as unknown as typeof fetch;
  const msg = await makeClient(fn).messages.create({ model: "claude-opus-5-5", max_tokens: 10, messages: [{ role: "user", content: "hi" }] });
  assert.equal(n, 2);
  assert.equal(msg.content[0].type === "text" && msg.content[0].text, "ok");
});
