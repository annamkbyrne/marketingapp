// Parse our own SSE protocol from a fetch() body (EventSource can't POST). Pattern from
// knowledge/agent-console-engineer/examples/sse.mts: buffer, split on blank lines, tolerate split chunks.
/** @param {ReadableStream<Uint8Array>} body @returns {AsyncGenerator<{event: string, data: any}>} */
export async function* parseSse(body) {
  const reader = body.getReader();
  const dec = new TextDecoder();
  let buf = "";
  try {
    for (;;) {
      const { value, done } = await reader.read();
      if (value) buf += dec.decode(value, { stream: true }).replace(/\r\n/g, "\n");
      let i;
      while ((i = buf.indexOf("\n\n")) !== -1) {
        const block = buf.slice(0, i);
        buf = buf.slice(i + 2);
        let event = "message";
        const data = [];
        for (const line of block.split("\n")) {
          if (line.startsWith("event:")) event = line.slice(6).trim();
          else if (line.startsWith("data:")) data.push(line.slice(5).replace(/^ /, ""));
        }
        if (!data.length) continue;
        let parsed;
        try { parsed = JSON.parse(data.join("\n")); } catch { continue; } // ignore malformed events
        yield { event, data: parsed };
      }
      if (done) return;
    }
  } finally {
    reader.releaseLock?.();
  }
}
