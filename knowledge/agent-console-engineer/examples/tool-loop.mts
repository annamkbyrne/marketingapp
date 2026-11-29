// Worked example: the agent-chat tool loop with the official SDK (@anthropic-ai/sdk), streaming.
// - client.messages.stream(...) + .on("text") + finalMessage()
// - strict tools, tool_choice auto (Opus 5.5 rejects forced any/tool)
// - run every tool_use, return ALL tool_results in ONE user message, tool_results first
// - stop on refusal / max_tokens; cap turns; deadline → handoff
// propose_changes never commits: it validates against the allow-list and stores a proposal.
import Anthropic from "@anthropic-ai/sdk";
import { checkProposal, type ProposedFile } from "../../security-expert/examples/allowlist.mts";

export const tools: Anthropic.Tool[] = [
  {
    name: "propose_changes",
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
  },
];

export type LoopDeps = {
  client: Anthropic;
  model: string;
  system: string;
  saveProposal: (summary: string, files: ProposedFile[]) => Promise<string>;
  onText: (t: string) => void;
  onProposal: (id: string) => void;
  maxTurns?: number;
  deadlineMs?: number;
  now?: () => number;
};

export async function runChatTurn(messages: Anthropic.MessageParam[], d: LoopDeps) {
  const start = (d.now ?? Date.now)();
  const convo = [...messages];
  for (let turn = 0; turn < (d.maxTurns ?? 8); turn++) {
    const stream = d.client.messages.stream({
      model: d.model,
      max_tokens: 16000,
      system: d.system,
      output_config: { effort: "medium" },
      tools,
      messages: convo,
    });
    stream.on("text", d.onText);
    const msg = await stream.finalMessage();
    convo.push({ role: "assistant", content: msg.content });

    if (msg.stop_reason === "refusal") return { status: "refused" as const, convo };
    if (msg.stop_reason === "max_tokens") return { status: "truncated" as const, convo };
    if (msg.stop_reason !== "tool_use") return { status: "done" as const, convo };

    const results: Anthropic.ToolResultBlockParam[] = [];
    for (const block of msg.content) {
      if (block.type !== "tool_use") continue;
      results.push(await runTool(block, d));
    }
    convo.push({ role: "user", content: results }); // tool_results only, all in one message

    if ((d.now ?? Date.now)() - start > (d.deadlineMs ?? 45_000)) return { status: "handoff" as const, convo };
  }
  return { status: "turn_limit" as const, convo };
}

async function runTool(block: Anthropic.ToolUseBlock, d: LoopDeps): Promise<Anthropic.ToolResultBlockParam> {
  const err = (content: string): Anthropic.ToolResultBlockParam => ({ type: "tool_result", tool_use_id: block.id, content, is_error: true });
  if (block.name !== "propose_changes") return err(`Unknown tool: ${block.name}`);
  const input = block.input as { summary?: unknown; files?: unknown };
  if (typeof input.summary !== "string" || !Array.isArray(input.files)) return err("Invalid input: need summary and files");
  const files = input.files as ProposedFile[];
  const verdict = checkProposal(files);
  if (!verdict.ok) return err(`Rejected: ${verdict.reason}. Only content/, src/styles/ and docs/ files can be proposed.`);
  const id = await d.saveProposal(input.summary, files);
  d.onProposal(id);
  return { type: "tool_result", tool_use_id: block.id, content: `Saved proposal ${id}. The owner will review it.` };
}
