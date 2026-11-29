// Worked example: our own SSE protocol between the agent-chat function and the browser.
// Server side: encode events into a ReadableStream body. Client side: parse a fetch() body.
// (EventSource can't POST, so the browser uses fetch + reader.) See ../docs/claude-messages-streaming-tools.md
export type ChatEvent =
  | { event: "text"; data: string }
  | { event: "proposal"; data: { id: string } }
  | { event: "handoff"; data: { jobId?: string } }
  | { event: "error"; data: string }
  | { event: "done"; data: Record<string, never> };

const enc = new TextEncoder();
export const encodeEvent = (e: ChatEvent) => enc.encode(`event: ${e.event}\ndata: ${JSON.stringify(e.data)}\n\n`);

/** Server: wrap an async generator of events as a streaming Response (Netlify: ≤60 s, ≤20 MB). */
export function sseResponse(events: AsyncIterable<ChatEvent>): Response {
  const body = new ReadableStream<Uint8Array>({
    async start(controller) {
      try { for await (const e of events) controller.enqueue(encodeEvent(e)); }
      catch { controller.enqueue(encodeEvent({ event: "error", data: "Something went wrong. Try again." })); }
      finally { controller.close(); }
    },
  });
  return new Response(body, { headers: { "content-type": "text/event-stream", "cache-control": "no-store" } });
}

/** Client: parse an SSE body, tolerating events split across chunks. */
export async function* parseSse(body: ReadableStream<Uint8Array>): AsyncGenerator<ChatEvent> {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (value) buf += dec.decode(value, { stream: true });
    let i: number;
    while ((i = buf.indexOf("\n\n")) !== -1) {
      const block = buf.slice(0, i); buf = buf.slice(i + 2);
      let event = "message", data = "";
      for (const line of block.split("\n")) {
        if (line.startsWith("event: ")) event = line.slice(7);
        else if (line.startsWith("data: ")) data += line.slice(6);
      }
      yield { event, data: JSON.parse(data) } as ChatEvent;
    }
    if (done) return;
  }
}
