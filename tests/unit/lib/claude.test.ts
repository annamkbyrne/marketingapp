import { describe, it, expect, vi } from "vitest";
import Anthropic from "@anthropic-ai/sdk";
import {
  resolveModel,
  makeClient,
  toSafeError,
  parseProposeInput,
  streamChatTurn,
  proposeChangesTool,
  type ProposeHandler,
} from "../../../netlify/functions/_lib/claude";

function errorFetch(status: number, type: string, headers: Record<string, string> = {}) {
  const fn = vi.fn(async () =>
    new Response(JSON.stringify({ type: "error", error: { type, message: "secret raw text" }, request_id: "req_test" }), {
      status,
      headers: { "content-type": "application/json", "request-id": "req_test", ...headers },
    }),
  );
  return fn as unknown as typeof fetch & ReturnType<typeof vi.fn>;
}

const ask = (client: Anthropic) =>
  client.messages.create({ model: "claude-opus-5-5", max_tokens: 10, messages: [{ role: "user", content: "hi" }] }).catch((e) => e);

describe("resolveModel", () => {
  it("maps aliases, inherit and missing to the allow-list", () => {
    expect(resolveModel("opus")).toBe("claude-opus-5-5");
    expect(resolveModel("inherit")).toBe("claude-opus-5-5");
    expect(resolveModel(undefined)).toBe("claude-opus-5-5");
    expect(resolveModel("")).toBe("claude-opus-5-5");
    expect(resolveModel(" sonnet ")).toBe("claude-sonnet-5-5");
    expect(resolveModel("haiku")).toBe("claude-haiku-5-5");
  });
  it("accepts the three full ids", () => {
    for (const id of ["claude-opus-5-5", "claude-sonnet-5-5", "claude-haiku-5-5"]) expect(resolveModel(id)).toBe(id);
  });
  it("rejects everything else, including prototype keys", () => {
    expect(() => resolveModel("claude-some-expensive-model")).toThrow(/not allowed/);
    expect(() => resolveModel("constructor")).toThrow();
    expect(() => resolveModel("__proto__")).toThrow();
  });
});

describe("makeClient", () => {
  it("requires an api key", () => {
    expect(() => makeClient({ apiKey: "" })).toThrow(/ANTHROPIC_API_KEY/);
  });
  it("sends requests to the injected baseURL with the injected fetch", async () => {
    const f = vi.fn(async () => new Response(JSON.stringify({ id: "m", type: "message", role: "assistant", model: "x", content: [], stop_reason: "end_turn", stop_sequence: null, usage: { input_tokens: 1, output_tokens: 1 } }), { status: 200, headers: { "content-type": "application/json" } }));
    await makeClient({ apiKey: "test-key", baseURL: "http://mock.local", fetch: f as unknown as typeof fetch }).messages.create({ model: "claude-opus-5-5", max_tokens: 1, messages: [{ role: "user", content: "hi" }] });
    expect(String((f.mock.calls[0] as unknown[])[0])).toContain("http://mock.local");
  });
});

describe("toSafeError", () => {
  it("429 is retryable and carries the request id but not the raw text", async () => {
    const err = await ask(makeClient({ apiKey: "test-key", fetch: errorFetch(429, "rate_limit_error", { "retry-after": "0" }), maxRetries: 0 }));
    expect(err).toBeInstanceOf(Anthropic.RateLimitError);
    const safe = toSafeError(err);
    expect(safe).toMatchObject({ status: 429, retryable: true, requestId: "req_test" });
    expect(JSON.stringify(safe)).not.toMatch(/secret raw text|rate_limit_error|test-key/);
  });
  it("401 is not retried by the SDK and is not retryable", async () => {
    const f = errorFetch(401, "authentication_error");
    const err = await ask(makeClient({ apiKey: "test-key", fetch: f }));
    expect(f).toHaveBeenCalledTimes(1);
    expect(toSafeError(err)).toMatchObject({ status: 502, retryable: false });
  });
  it("maps 400, 403, 413, 529, 500", async () => {
    const cases: [number, string, number, boolean][] = [
      [400, "invalid_request_error", 502, false],
      [403, "permission_error", 502, false],
      [413, "request_too_large", 413, false],
      [529, "overloaded_error", 502, true],
      [500, "api_error", 502, true],
    ];
    for (const [status, type, want, retryable] of cases) {
      const err = await ask(makeClient({ apiKey: "test-key", fetch: errorFetch(status, type, { "x-should-retry": "false" }), maxRetries: 0 }));
      expect(toSafeError(err), String(status)).toMatchObject({ status: want, retryable });
    }
  });
  it("connection failures map to 504 and unknown errors to a generic 500", async () => {
    const f = vi.fn(async () => { throw new TypeError("network down"); }) as unknown as typeof fetch;
    const err = await ask(makeClient({ apiKey: "test-key", fetch: f, maxRetries: 0 }));
    expect(toSafeError(err)).toMatchObject({ status: 504, retryable: true });
    expect(toSafeError(new Error("boom with sk-ant-secret"))).toEqual({ status: 500, userMessage: "Something went wrong. Try again.", requestId: undefined, retryable: false });
  });
});

describe("parseProposeInput", () => {
  it("accepts a well-formed input and rejects bad shapes", () => {
    const ok = { summary: "s", files: [{ path: "content/a.md", action: "create", content: "x" }] };
    expect(parseProposeInput(ok)).toEqual(ok);
    expect(parseProposeInput(null)).toBeNull();
    expect(parseProposeInput({ summary: 1, files: [] })).toBeNull();
    expect(parseProposeInput({ summary: "s", files: [{ path: "a", action: "rename", content: "" }] })).toBeNull();
    expect(parseProposeInput({ summary: "s", files: ["a"] })).toBeNull();
  });
});

// ---- streamChatTurn with a fake client (no network)

type FakeMsg = { content: any[]; stop_reason: string; usage?: Record<string, number> };
function fakeClient(script: FakeMsg[]) {
  const calls: any[] = [];
  const client = {
    messages: {
      stream: (params: any) => {
        calls.push(structuredClone(params));
        const next = script.shift();
        if (!next) throw new Error("script exhausted");
        const handlers: ((t: string) => void)[] = [];
        const s = {
          on(ev: string, cb: (t: string) => void) { if (ev === "text") handlers.push(cb); return s; },
          async finalMessage() {
            for (const b of next.content) if (b.type === "text") handlers.forEach((h) => h(b.text));
            return { ...next, usage: { input_tokens: 10, output_tokens: 5, cache_read_input_tokens: 2, cache_creation_input_tokens: 1, ...next.usage } };
          },
        };
        return s;
      },
    },
  };
  return { client: client as unknown as Pick<Anthropic, "messages">, calls };
}

const toolUse = (id: string, input: unknown, name = "propose_changes") => ({ type: "tool_use", id, name, input });
const goodInput = { summary: "Add post", files: [{ path: "content/blog/a.md", action: "create", content: "# hi" }] };

function deps(client: Pick<Anthropic, "messages">, propose: ProposeHandler, extra: Record<string, unknown> = {}) {
  return { client, model: "opus", system: "sys", propose, onText: vi.fn(), onProposal: vi.fn(), ...extra };
}

describe("streamChatTurn", () => {
  it("sends the pinned request shape: allow-listed model, strict tool, auto tool_choice, effort, 16000 tokens", async () => {
    const { client, calls } = fakeClient([{ content: [{ type: "text", text: "Hello" }], stop_reason: "end_turn" }]);
    const d = deps(client, vi.fn(), { model: "sonnet", effort: "high" });
    const r = await streamChatTurn([{ role: "user", content: "hi" }], d);
    expect(r.status).toBe("done");
    expect(d.onText).toHaveBeenCalledWith("Hello");
    const p = calls[0];
    expect(p).toMatchObject({ model: "claude-sonnet-5-5", max_tokens: 16000, tool_choice: { type: "auto" }, output_config: { effort: "high" } });
    expect(p.tools[0].strict).toBe(true);
    expect(p.tools[0].name).toBe(proposeChangesTool.name);
    expect(p.system[0].cache_control).toEqual({ type: "ephemeral" });
    expect(r.usage).toEqual({ inputTokens: 10, outputTokens: 5, cacheReadInputTokens: 2, cacheCreationInputTokens: 1 });
  });

  it("rejects a model outside the allow-list before calling the API", async () => {
    const { client, calls } = fakeClient([]);
    await expect(streamChatTurn([], deps(client, vi.fn(), { model: "claude-fancy-9" }))).rejects.toThrow(/not allowed/);
    expect(calls).toHaveLength(0);
  });

  it("runs parallel tool calls and returns ALL results in ONE user message, then finishes", async () => {
    const { client, calls } = fakeClient([
      { content: [toolUse("t1", goodInput), toolUse("t2", { nope: true }), toolUse("t3", goodInput, "other_tool")], stop_reason: "tool_use" },
      { content: [{ type: "text", text: "Done" }], stop_reason: "end_turn" },
    ]);
    const propose = vi.fn<ProposeHandler>(async () => ({ ok: true, id: "p1" }));
    const d = deps(client, propose);
    const r = await streamChatTurn([{ role: "user", content: "go" }], d);
    expect(r.status).toBe("done");
    expect(propose).toHaveBeenCalledTimes(1);
    expect(d.onProposal).toHaveBeenCalledWith("p1");
    expect(r.proposalIds).toEqual(["p1"]);
    const second = calls[1].messages;
    const toolMsg = second[second.length - 1];
    expect(toolMsg.role).toBe("user");
    expect(toolMsg.content.map((b: any) => [b.tool_use_id, !!b.is_error])).toEqual([["t1", false], ["t2", true], ["t3", true]]);
    expect(toolMsg.content.every((b: any) => b.type === "tool_result")).toBe(true);
  });

  it("turns a rejected proposal or a throwing handler into is_error results without leaking internals", async () => {
    const { client } = fakeClient([
      { content: [toolUse("t1", goodInput)], stop_reason: "tool_use" },
      { content: [toolUse("t2", goodInput)], stop_reason: "tool_use" },
      { content: [], stop_reason: "end_turn" },
    ]);
    let n = 0;
    const propose: ProposeHandler = async () => {
      if (n++ === 0) return { ok: false, reason: "path not allowed" };
      throw new Error("blobs password=hunter2");
    };
    const r = await streamChatTurn([], deps(client, propose));
    const results = r.convo.filter((m) => m.role === "user").flatMap((m) => m.content as any[]);
    expect(results[0]).toMatchObject({ is_error: true, content: "Rejected: path not allowed" });
    expect(results[1].is_error).toBe(true);
    expect(JSON.stringify(results[1])).not.toContain("hunter2");
    expect(r.proposalIds).toEqual([]);
  });

  it("stops on refusal and on max_tokens without running tools", async () => {
    for (const [stop, status] of [["refusal", "refused"], ["max_tokens", "truncated"]] as const) {
      const { client } = fakeClient([{ content: [toolUse("t1", goodInput)], stop_reason: stop }]);
      const propose = vi.fn<ProposeHandler>();
      expect((await streamChatTurn([], deps(client, propose))).status).toBe(status);
      expect(propose).not.toHaveBeenCalled();
    }
  });

  it("hands off at the deadline, after the tool results are in the conversation", async () => {
    const { client, calls } = fakeClient([
      { content: [toolUse("t1", goodInput)], stop_reason: "tool_use" },
      { content: [{ type: "text", text: "never" }], stop_reason: "end_turn" },
    ]);
    let t = 0;
    const r = await streamChatTurn([], deps(client, async () => ({ ok: true, id: "p1" }), { now: () => (t += 50_000), deadlineMs: 45_000 }));
    expect(r.status).toBe("handoff");
    expect(calls).toHaveLength(1);
    expect(r.convo.at(-1)?.role).toBe("user"); // ready to resume in a background job
  });

  it("caps the number of turns", async () => {
    const script = Array.from({ length: 3 }, () => ({ content: [toolUse("t", goodInput)], stop_reason: "tool_use" }));
    const { client } = fakeClient(script);
    const r = await streamChatTurn([], deps(client, async () => ({ ok: true, id: "p" }), { maxTurns: 3 }));
    expect(r.status).toBe("turn_limit");
  });

  it("lets typed SDK errors propagate for toSafeError", async () => {
    const sdkError = await ask(makeClient({ apiKey: "test-key", fetch: errorFetch(429, "rate_limit_error"), maxRetries: 0 }));
    const client = { messages: { stream: () => ({ on() { return this; }, finalMessage: async () => { throw sdkError; } }) } } as unknown as Pick<Anthropic, "messages">;
    const err = await streamChatTurn([], deps(client, vi.fn())).catch((e) => e);
    expect(toSafeError(err).status).toBe(429);
  });
});
