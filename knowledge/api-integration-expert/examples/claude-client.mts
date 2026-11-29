// Worked example: _lib/claude.ts — one module that owns model choice and error mapping for the Claude API.
// Uses the official SDK's typed errors (no string matching). See ../docs/claude-api-reference.md.
import Anthropic from "@anthropic-ai/sdk";

const MODELS: Record<string, string> = {
  opus: "claude-opus-5-5", inherit: "claude-opus-5-5", "": "claude-opus-5-5",
  sonnet: "claude-sonnet-5-5", haiku: "claude-haiku-5-5",
  "claude-opus-5-5": "claude-opus-5-5", "claude-sonnet-5-5": "claude-sonnet-5-5", "claude-haiku-5-5": "claude-haiku-5-5",
};

/** Agent files say opus/sonnet/haiku (or a full ID). Anything else is refused, so an edited file can't pick a model. */
export function resolveModel(value: string | undefined): string {
  const id = MODELS[(value ?? "").trim()];
  if (!id) throw new Error(`Model not allowed: ${value}`);
  return id;
}

export type SafeError = { status: number; userMessage: string; requestId?: string; retryable: boolean };

/** Map SDK errors to something safe to show the owner, plus what to log. Most specific first. */
export function toSafeError(err: unknown): SafeError {
  if (err instanceof Anthropic.RateLimitError)
    return { status: 429, userMessage: "The AI service is busy or today's limit is reached. Try again later.", requestId: err.requestID ?? undefined, retryable: true };
  if (err instanceof Anthropic.AuthenticationError)
    return { status: 502, userMessage: "The AI service rejected our key. The owner needs to check ANTHROPIC_API_KEY.", requestId: err.requestID ?? undefined, retryable: false };
  if (err instanceof Anthropic.BadRequestError)
    return { status: 502, userMessage: "The request to the AI service was invalid.", requestId: err.requestID ?? undefined, retryable: false };
  if (err instanceof Anthropic.InternalServerError)
    return { status: 502, userMessage: "The AI service had a problem. Try again.", requestId: err.requestID ?? undefined, retryable: true };
  if (err instanceof Anthropic.APIConnectionError)
    return { status: 504, userMessage: "Couldn't reach the AI service. Try again.", retryable: true };
  return { status: 500, userMessage: "Something went wrong. Try again.", retryable: false };
}

export function makeClient(fetchFn?: typeof fetch) {
  // The SDK reads ANTHROPIC_API_KEY from process.env and retries 408/409/429/5xx twice by default.
  return new Anthropic({ ...(fetchFn ? { fetch: fetchFn, apiKey: "test-key" } : {}) });
}
