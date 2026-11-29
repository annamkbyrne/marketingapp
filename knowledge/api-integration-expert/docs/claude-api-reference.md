# Claude API: Messages, models, streaming, tool use, errors

Sources (read 2026-11-29):
- https://platform.claude.com/docs/en/api/messages/create
- https://platform.claude.com/docs/en/about-claude/models/overview
- https://platform.claude.com/docs/en/build-with-claude/streaming
- https://platform.claude.com/docs/en/agents-and-tools/tool-use/overview
- https://platform.claude.com/docs/en/agents-and-tools/tool-use/handle-tool-calls
- https://platform.claude.com/docs/en/api/errors
- https://platform.claude.com/docs/en/build-with-claude/prompt-caching

## Messages API
- `POST /v1/messages`. Required: `model`, `max_tokens`, `messages`. Common optional fields: `system`, `tools`, `tool_choice`, `stream`, `thinking`, `output_config` (holds `effort`), `metadata`.
- Response: `id`, `content` (blocks), `stop_reason`, `usage`.
- `stop_reason` is one of `end_turn`, `max_tokens`, `stop_sequence`, `tool_use`, `pause_turn`, `refusal`, `model_context_window_exceeded`.
- `usage` includes `input_tokens`, `output_tokens`, `cache_creation_input_tokens`, `cache_read_input_tokens`, `output_tokens_details.thinking_tokens`, `service_tier` and `speed`.
- The docs' raw HTTP examples send the header `anthropic-version: 2026-10-21`. The SDK sets it for you.

## Models (allow-list)
| Alias in agent file | ID | Price per million tokens (in/out) | Default effort | Thinking |
|---|---|---|---|---|
| `opus` (default) | `claude-opus-5-5` | $4 / $20 | `medium` | adaptive, always on |
| `sonnet` | `claude-sonnet-5-5` | $2 / $10 | `high` | adaptive |
| `haiku` | `claude-haiku-5-5` | from $0.10 / $0.50 | `medium` | adaptive |
All three have a 1M-token context window and 128K max output.

## Streaming
- Event order: `message_start` → (`content_block_start` → `content_block_delta`… → `content_block_stop`)… → `message_delta` → `message_stop`. `ping` and `error` events can arrive at any time.
- Delta types: `text_delta`, `input_json_delta` (tool input), `thinking_delta`.
- TypeScript: `client.messages.stream({...}).on("text", cb)`, then `await stream.finalMessage()` for the complete `Message`.
- Errors after the HTTP 200 arrive as `error` events. **"The SDK doesn't retry an error in a stream."** Catch it and tell the user.

## Tool use
- A `tool_use` block has `id` (matches the result later), `name`, and `input` (conforms to `input_schema`).
- A `tool_result` block has `type: "tool_result"`, `tool_use_id`, `content` (a string or blocks) and optionally `is_error: true`.
- **"In the user message containing tool results, the `tool_result` blocks must come FIRST in the content array. Any text must come AFTER all tool results."**
- Parallel calls: run them all and return **all** results in one user message.
- On failure: send `is_error: true` with a message. "Claude might then call the tool again … so limit how many retries your loop allows."
- Tool definitions: `name`, `description`, `input_schema`, and `strict: true` so inputs match the schema. `tool_choice` defaults to `auto`. Opus 5.5 and Sonnet 5.5 reject forced `any`/`tool`.

## Errors
| Status | Type | Our handling |
|---|---|---|
| 400 | `invalid_request_error` (also returned when a spend limit you set is reached) | Log it; tell the user generically |
| 401 | `authentication_error` | Key problem. Alert the owner. "CORS requests are not allowed" means the call came from a browser: never do that |
| 403 | `permission_error` | Check the workspace |
| 413 | `request_too_large` (Messages API maximum is 128 MB) | Trim the history |
| 429 | `rate_limit_error` (`error.details.error_code: enforced_spend_limit_reached` for the spend cap) | Back off; retry little after a spend-cap 429 |
| 500 | `api_error` | Retry unless `x-should-retry: false` |
| 504 | `timeout_error` | Use streaming |
| 529 | `overloaded_error` | Retry with backoff |
- Error body: `{"type":"error","error":{"type":"…","message":"…"},"request_id":"req_…"}`. Log `request_id`, never the key.
- SDK retries: "up to two times (three attempts in all)" for connection errors, 408, 409, 429 and ≥500. It follows `x-should-retry` and `retry-after`, with backoff of 0.5 to 8 s.

## Prompt caching
- Prefix order: `tools` → `system` → `messages`. Enable with top-level `cache_control: { type: "ephemeral" }` or per-block breakpoints (max 4).
- TTL is 5 minutes by default, with a 1-hour option. Minimum cacheable prefix is **512 tokens** on Opus 5.5, Sonnet 5.5 and Haiku 5.5.
- Price: cache writes cost 1.25× input (5 min) or 2× (1 h). Cache reads cost 0.1×. Check `usage.cache_read_input_tokens`.
