import { test } from "node:test";
import assert from "node:assert/strict";
import { sseResponse, parseSse, encodeEvent, type ChatEvent } from "./sse.mts";

test("round trip: server events arrive in order on the client", async () => {
  async function* gen(): AsyncGenerator<ChatEvent> {
    yield { event: "text", data: "Hello" };
    yield { event: "text", data: ", world — ünïcode ✓" };
    yield { event: "proposal", data: { id: "p_123" } };
    yield { event: "done", data: {} };
  }
  const res = sseResponse(gen());
  assert.equal(res.headers.get("content-type"), "text/event-stream");
  assert.equal(res.headers.get("cache-control"), "no-store");
  const got: ChatEvent[] = [];
  for await (const e of parseSse(res.body!)) got.push(e);
  assert.deepEqual(got.map((e) => e.event), ["text", "text", "proposal", "done"]);
  assert.equal(got[1].data, ", world — ünïcode ✓");
});

test("parser handles events split across arbitrary chunk boundaries", async () => {
  const bytes = new Uint8Array([...encodeEvent({ event: "text", data: "split me" }), ...encodeEvent({ event: "done", data: {} })]);
  const body = new ReadableStream<Uint8Array>({
    start(c) { for (let i = 0; i < bytes.length; i += 3) c.enqueue(bytes.slice(i, i + 3)); c.close(); },
  });
  const got: ChatEvent[] = [];
  for await (const e of parseSse(body)) got.push(e);
  assert.deepEqual(got, [{ event: "text", data: "split me" }, { event: "done", data: {} }]);
});

test("a thrown generator becomes a generic error event, not a broken stream", async () => {
  async function* bad(): AsyncGenerator<ChatEvent> { yield { event: "text", data: "a" }; throw new Error("secret detail"); }
  const got: ChatEvent[] = [];
  for await (const e of parseSse(sseResponse(bad()).body!)) got.push(e);
  assert.equal(got.at(-1)!.event, "error");
  assert.ok(!JSON.stringify(got).includes("secret detail"));
});
