---
name: streaming-sse
description: "Stream Claude output from a Netlify Function to the browser as server-sent events and read it with fetch. Use when building or changing streaming chat."
user-invocable: false
metadata:
  roster-id: S21
  used-by: "api-integration-expert, agent-console-engineer, netlify-engineer"
---
# Streaming (SSE) end to end

- Server: build a `ReadableStream`; for each event enqueue `event: <name>\ndata: <json>\n\n`. Events: `text`, `proposal` (id only), `handoff`, `error`, `done`. Headers `content-type: text/event-stream`, `cache-control: no-store`.
- Forward only text deltas and our own events; never raw API errors or internal data.
- Deadline: stop the tool loop at ~45 s and send `handoff` with the conversation so the UI can start a background job (60 s limit).
- Client: `fetch` POST + `response.body.getReader()` + `TextDecoder`; split on blank lines; handle partial chunks. `EventSource` can't POST.
- Provide Stop (AbortController); handle network drop by showing a retry.
- Accessibility: no `aria-live` on streaming text; one status region announcing "replying" and "reply complete".
