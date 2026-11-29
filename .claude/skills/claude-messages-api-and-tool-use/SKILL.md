---
name: claude-messages-api-and-tool-use
description: "Call the Claude Messages API from Netlify Functions with streaming, tools, effort, caching and correct stop-reason handling. Use when writing or reviewing any Claude API code."
user-invocable: false
metadata:
  roster-id: S14
  used-by: "meta-agent, api-integration-expert, agent-console-engineer"
---
# Claude Messages API and tool use

Use the official `@anthropic-ai/sdk`. Never guess SDK names: check https://platform.claude.com/docs before using a new feature.

- Models (allow-list): `claude-opus-5-5` (default), `claude-sonnet-5-5`, `claude-haiku-5-5`. Map `opus`/`sonnet`/`haiku`/`inherit` server-side; reject anything else.
- Opus 5.5: thinking always on (don't send `disabled` or `budget_tokens`); default effort `medium`; set `output_config: { effort }` explicitly. Forced `tool_choice` (`any`/`tool`) returns 400 on Opus 5.5 and Sonnet 5.5: use `auto` and instruct in the prompt.
- Stream with `client.messages.stream({...})`; `stream.on("text", ...)`; `await stream.finalMessage()` for the full message.
- Tool loop: on `stop_reason: "tool_use"`, run every `tool_use` block, return **all** `tool_result`s in one user message (`is_error: true` on failure). Stop on `end_turn`.
- Check `refusal` and `max_tokens` before running tools. Consider server-side fallbacks (beta `server-side-fallback-2026-07-01`, `fallbacks: "default"`).
- Tools: `strict: true`; with streaming set `eager_input_streaming: true` and then validate each input yourself (zod).
- Cache the stable prefix (system + tools) with `cache_control: { type: "ephemeral" }`.
- `max_tokens` 16000 for chat turns; record `usage` for the daily budget.
- Never put the API key anywhere but `process.env.ANTHROPIC_API_KEY` in a function.
