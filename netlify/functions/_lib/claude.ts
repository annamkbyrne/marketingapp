// _lib/claude.ts: the one module that owns model choice, client construction, error mapping
// and the streaming tool loop for the Claude API. Uses the official @anthropic-ai/sdk.
// Docs: knowledge/api-integration-expert/docs/claude-api-reference.md (read 2026-11-29).
//
// Rules this module enforces:
// - Only the three allow-listed models can be used (resolveModel throws otherwise).
// - The API key is passed in by the caller from process.env; this file never reads env itself.
// - Base-URL / fetch overrides are explicit options. The caller decides when they are allowed.
// - Opus 5.5 and Sonnet 5.5 reject forced tool_choice, so we use "auto".
// - The SDK already retries 408/409/429/5xx twice. Do not add a second retry layer.
import Anthropic from "@anthropic-ai/sdk";

// ---------------------------------------------------------------- models

const MODELS: Readonly<Record<string, string>> = {
  opus: "claude-opus-5-5",
  inherit: "claude-opus-5-5",
  "": "claude-opus-5-5",
  sonnet: "claude-sonnet-5-5",
  haiku: "claude-haiku-5-5",
  "claude-opus-5-5": "claude-opus-5-5",
  "claude-sonnet-5-5": "claude-sonnet-5-5",
  "claude-haiku-5-5": "claude-haiku-5-5",
};

export const DEFAULT_MODEL = "claude-opus-5-5";

/** Agent files say opus/sonnet/haiku/inherit (or a full ID). Missing means opus. Anything else throws. */
export function resolveModel(value: string | undefined | null): string {
  const key = (value ?? "").trim();
  const id = Object.hasOwn(MODELS, key) ? MODELS[key] : undefined;
  if (!id) throw new Error(`Model not allowed: ${key.slice(0, 60)}`);
  return id;
}

// ---------------------------------------------------------------- client

export type ClaudeClientOptions = {
  apiKey: string;
  /** Test or local mock only. The caller must gate this (see docs/design/integrations.md). */
  baseURL?: string;
  /** Test double for fetch. */
  fetch?: typeof fetch;
  /** SDK default is 2. Leave it unless a test needs 0. */
  maxRetries?: number;
};

export const DEFAULT_ANTHROPIC_BASE_URL = "https://api.anthropic.com";

export function makeClient(opts: ClaudeClientOptions): Anthropic {
  if (!opts.apiKey) throw new Error("ANTHROPIC_API_KEY is not set");
  return new Anthropic({
    apiKey: opts.apiKey,
    // ALWAYS explicit (Quinn, Wave 2; Rook T16): without it the SDK reads ANTHROPIC_BASE_URL from the env on its own.
    baseURL: opts.baseURL || DEFAULT_ANTHROPIC_BASE_URL,
    ...(opts.fetch ? { fetch: opts.fetch } : {}),
    ...(opts.maxRetries !== undefined ? { maxRetries: opts.maxRetries } : {}),
  });
}

// ---------------------------------------------------------------- errors

export type SafeError = {
  /** HTTP status our function should return to the browser. */
  status: number;
  /** Safe to show the owner. Never contains the key, raw API text or internals. */
  userMessage: string;
  /** Claude request id (req_...), safe and useful to log. */
  requestId?: string;
  retryable: boolean;
};

/** Map SDK typed errors (no string matching) to a user-safe message plus what to log. Most specific first. */
export function toSafeError(err: unknown): SafeError {
  const requestId = err instanceof Anthropic.APIError ? (err.requestID ?? undefined) : undefined;
  if (err instanceof Anthropic.RateLimitError)
    return { status: 429, userMessage: "The AI service is busy or today's limit is reached. Try again later.", requestId, retryable: true };
  if (err instanceof Anthropic.AuthenticationError)
    return { status: 502, userMessage: "The AI service rejected our key. The owner needs to check ANTHROPIC_API_KEY.", requestId, retryable: false };
  if (err instanceof Anthropic.PermissionDeniedError)
    return { status: 502, userMessage: "The AI service refused this request. The owner needs to check the workspace.", requestId, retryable: false };
  if (err instanceof Anthropic.BadRequestError)
    // Also returned when a workspace spend limit is reached.
    return { status: 502, userMessage: "The request to the AI service was invalid or a limit was reached.", requestId, retryable: false };
  if (err instanceof Anthropic.APIError && err.status === 413)
    return { status: 413, userMessage: "The conversation is too long. Start a new chat.", requestId, retryable: false };
  if (err instanceof Anthropic.APIError && err.status === 529)
    return { status: 502, userMessage: "The AI service is overloaded. Try again in a moment.", requestId, retryable: true };
  if (err instanceof Anthropic.InternalServerError)
    return { status: 502, userMessage: "The AI service had a problem. Try again.", requestId, retryable: true };
  if (err instanceof Anthropic.APIConnectionError) // includes APIConnectionTimeoutError
    return { status: 504, userMessage: "Couldn't reach the AI service. Try again.", retryable: true };
  // An `error` event AFTER the HTTP 200 becomes a plain APIError with status undefined and only `type` set
  // (sdk core/streaming.js: new APIError(undefined, body, undefined, headers, type)). Map by type (Kai, Wave 3).
  if (err instanceof Anthropic.APIError && err.status === undefined) {
    if (err.type === "overloaded_error" || err.type === "api_error")
      return { status: 502, userMessage: "The AI service is overloaded or had a problem. Try again in a moment.", requestId, retryable: true };
    if (err.type === "rate_limit_error")
      return { status: 429, userMessage: "The AI service is busy or today's limit is reached. Try again later.", requestId, retryable: true };
  }
  return { status: 500, userMessage: "Something went wrong. Try again.", retryable: false };
}

// ---------------------------------------------------------------- the propose_changes tool

export type ProposedFile = {
  path: string;
  action: "create" | "update" | "delete";
  content: string;
};

export type ProposeInput = { summary: string; files: ProposedFile[] };

/** The handler validates business rules (allow-list, sizes, counts) and stores the proposal. It never commits. */
export type ProposeResult = { ok: true; id: string } | { ok: false; reason: string };
export type ProposeHandler = (input: ProposeInput) => Promise<ProposeResult>;

export const PROPOSE_TOOL_NAME = "propose_changes";

export const proposeChangesTool: Anthropic.Tool = {
  name: PROPOSE_TOOL_NAME,
  description: "Propose file changes for the owner to review. Nothing is committed until the owner clicks Approve.",
  strict: true,
  input_schema: {
    type: "object",
    additionalProperties: false,
    required: ["summary", "files"],
    properties: {
      summary: { type: "string" },
      files: {
        type: "array",
        items: {
          type: "object",
          additionalProperties: false,
          required: ["path", "action", "content"],
          properties: {
            path: { type: "string" },
            action: { type: "string", enum: ["create", "update", "delete"] },
            content: { type: "string" },
          },
        },
      },
    },
  },
  // Cache the stable prefix (tools, then system). Minimum cacheable prefix is 512 tokens on these models;
  // below that the marker is harmless and simply has no effect.
  cache_control: { type: "ephemeral" },
};

/** Shape check only. Schema-valid is not safe: the handler still applies the allow-list. */
export function parseProposeInput(raw: unknown): ProposeInput | null {
  if (typeof raw !== "object" || raw === null) return null;
  const { summary, files } = raw as { summary?: unknown; files?: unknown };
  if (typeof summary !== "string" || !Array.isArray(files)) return null;
  const out: ProposedFile[] = [];
  for (const f of files) {
    if (typeof f !== "object" || f === null) return null;
    const { path, action, content } = f as Record<string, unknown>;
    if (typeof path !== "string" || typeof content !== "string") return null;
    if (action !== "create" && action !== "update" && action !== "delete") return null;
    out.push({ path, action, content });
  }
  return { summary, files: out };
}

// ---------------------------------------------------------------- the chat turn (streaming tool loop)

export type Effort = "low" | "medium" | "high";

export type TokenUsage = {
  inputTokens: number;
  outputTokens: number;
  cacheReadInputTokens: number;
  cacheCreationInputTokens: number;
};

export type ChatTurnStatus =
  | "done" //        model ended its turn normally
  | "refused" //     stop_reason refusal
  | "truncated" //   max_tokens or context window reached
  | "handoff" //     deadline reached (or pause_turn); continue in a background job with `convo`
  | "turn_limit" // maxTurns reached
  | "budget"; //     beforeTurn() said stop (daily token budget reached) before a model call

export type ChatTurnResult = {
  status: ChatTurnStatus;
  /** Full conversation including assistant turns and tool results. Save it for a handoff or resume. */
  convo: Anthropic.MessageParam[];
  usage: TokenUsage;
  proposalIds: string[];
};

/** A read-only extra tool (Quinn, Wave 2: list_files / read_file per api.md). `run` returns the tool_result text. */
export type ExtraTool = {
  tool: Anthropic.Tool;
  /** Throw ToolInputError for a message that is safe to show the model; any other throw becomes a generic error. */
  run: (input: unknown) => Promise<string>;
};

export class ToolInputError extends Error {}

/** At most this many tool calls are run from one model response; the rest get is_error. */
export const MAX_TOOL_CALLS_PER_RESPONSE = 10;

export type ChatTurnDeps = {
  client: Pick<Anthropic, "messages">;
  /** Passed through resolveModel, so only allow-listed values work. */
  model: string | undefined;
  system: string;
  propose: ProposeHandler;
  onText: (delta: string) => void;
  /** Called with the proposal id (never its content). */
  onProposal?: (id: string) => void;
  effort?: Effort; // default "medium"
  maxTurns?: number; // default 8
  /** Stop starting new turns after this many ms and return "handoff". Default 45_000 (function limit is 60 s). */
  deadlineMs?: number;
  now?: () => number;
  signal?: AbortSignal;
  /** Extra read-only tools, offered after propose_changes. */
  extraTools?: ExtraTool[];
  /** Called before EVERY model call; return false to stop with status "budget" (Rook §3.4). */
  beforeTurn?: () => Promise<boolean>;
  /** Called after every model response with that response's usage (for the daily budget record). */
  onUsage?: (turnUsage: TokenUsage) => Promise<void> | void;
};

const MAX_TOKENS = 16000;

export async function streamChatTurn(
  messages: Anthropic.MessageParam[],
  deps: ChatTurnDeps,
): Promise<ChatTurnResult> {
  const model = resolveModel(deps.model);
  const now = deps.now ?? Date.now;
  const start = now();
  const convo: Anthropic.MessageParam[] = [...messages];
  const usage: TokenUsage = { inputTokens: 0, outputTokens: 0, cacheReadInputTokens: 0, cacheCreationInputTokens: 0 };
  const proposalIds: string[] = [];
  const finish = (status: ChatTurnStatus): ChatTurnResult => ({ status, convo, usage, proposalIds });

  // output_config is passed through an untyped spread so a pinned SDK whose types lag the API still compiles.
  const extra: Record<string, unknown> = { output_config: { effort: deps.effort ?? "medium" } };

  const extraTools = deps.extraTools ?? [];
  const tools: Anthropic.Tool[] = [
    // The cache marker goes on the LAST tool, so it covers every tool definition.
    ...[proposeChangesTool, ...extraTools.map((t) => t.tool)].map((t, i, all) => {
      const { cache_control: _omit, ...rest } = t;
      return i === all.length - 1 ? { ...rest, cache_control: { type: "ephemeral" as const } } : rest;
    }),
  ];

  for (let turn = 0; turn < (deps.maxTurns ?? 8); turn++) {
    if (deps.beforeTurn && !(await deps.beforeTurn())) return finish("budget");
    const stream = deps.client.messages.stream(
      {
        model,
        max_tokens: MAX_TOKENS,
        system: [{ type: "text", text: deps.system, cache_control: { type: "ephemeral" } }],
        tools,
        tool_choice: { type: "auto" }, // forced any/tool returns 400 on Opus 5.5 and Sonnet 5.5
        messages: convo,
        ...extra,
      },
      deps.signal ? { signal: deps.signal } : undefined,
    );
    stream.on("text", deps.onText);
    const msg = await stream.finalMessage(); // typed SDK errors propagate; the caller maps them with toSafeError

    const turnUsage: TokenUsage = {
      inputTokens: msg.usage.input_tokens,
      outputTokens: msg.usage.output_tokens,
      cacheReadInputTokens: msg.usage.cache_read_input_tokens ?? 0,
      cacheCreationInputTokens: msg.usage.cache_creation_input_tokens ?? 0,
    };
    usage.inputTokens += turnUsage.inputTokens;
    usage.outputTokens += turnUsage.outputTokens;
    usage.cacheReadInputTokens += turnUsage.cacheReadInputTokens;
    usage.cacheCreationInputTokens += turnUsage.cacheCreationInputTokens;
    await deps.onUsage?.(turnUsage);

    convo.push({ role: "assistant", content: msg.content }); // keep thinking blocks as returned

    // Check refusal and max_tokens BEFORE running any tool.
    if (msg.stop_reason === "refusal") return finish("refused");
    if (msg.stop_reason === "max_tokens" || msg.stop_reason === "model_context_window_exceeded") return finish("truncated");
    if (msg.stop_reason === "pause_turn") return finish("handoff");
    if (msg.stop_reason !== "tool_use") return finish("done");

    const results: Anthropic.ToolResultBlockParam[] = [];
    let calls = 0;
    for (const block of msg.content) {
      if (block.type !== "tool_use") continue;
      if (++calls > MAX_TOOL_CALLS_PER_RESPONSE) {
        results.push({ type: "tool_result", tool_use_id: block.id, content: "Too many tool calls in one turn. Make fewer calls.", is_error: true });
        continue;
      }
      const result = await runTool(block, deps);
      if (result.id) proposalIds.push(result.id);
      results.push(result.block);
    }
    if (results.length === 0) return finish("done");
    convo.push({ role: "user", content: results }); // all tool_results, first, in ONE user message

    if (now() - start > (deps.deadlineMs ?? 45_000)) return finish("handoff");
  }
  return finish("turn_limit");
}

async function runTool(
  block: Anthropic.ToolUseBlock,
  deps: ChatTurnDeps,
): Promise<{ block: Anthropic.ToolResultBlockParam; id?: string }> {
  const fail = (content: string) => ({
    block: { type: "tool_result", tool_use_id: block.id, content, is_error: true } as Anthropic.ToolResultBlockParam,
  });
  if (block.name !== PROPOSE_TOOL_NAME) {
    const extra = deps.extraTools?.find((t) => t.tool.name === block.name);
    if (!extra) return fail(`Unknown tool: ${block.name.slice(0, 64)}`);
    try {
      return { block: { type: "tool_result", tool_use_id: block.id, content: await extra.run(block.input) } };
    } catch (e) {
      return fail(e instanceof ToolInputError ? e.message : "The tool failed. Try again.");
    }
  }

  const input = parseProposeInput(block.input);
  if (!input) return fail("Invalid input: need summary and files with path, action and content.");

  let outcome: ProposeResult;
  try {
    outcome = await deps.propose(input);
  } catch {
    // Do not leak internals to the model or the browser; the caller logs details inside its handler.
    return fail("The proposal could not be saved. Try again.");
  }
  if (!outcome.ok) return fail(`Rejected: ${outcome.reason}`);

  deps.onProposal?.(outcome.id);
  return {
    id: outcome.id,
    block: { type: "tool_result", tool_use_id: block.id, content: `Saved proposal ${outcome.id}. The owner will review it.` },
  };
}
