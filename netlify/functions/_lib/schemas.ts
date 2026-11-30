// _lib/schemas.ts: zod schemas for request bodies, tool inputs and stored records (owner: Quinn).
// Limits: Rook §3.4 (body ≤ 256 KB, ≤ 60 messages, text ≤ 100 KB) are tighter than api.md (1 MB, 200, 50k chars);
// the security checklist wins. Browser history is CONTEXT ONLY: tool_use / tool_result blocks are accepted by the
// schema (they are what a handoff used to carry) but sanitizeHistory() drops them, so nothing from the browser is
// ever executed or replayed as a tool call (Rook T11).
import { z } from "zod";
import { INVISIBLE_CHARS, LIMITS } from "./allowlist";

export const AGENT_ID = /^[a-z0-9-]{1,64}$/;
/** Exactly what newProposalId() makes: "p_" + 16 random bytes as base64url (Rook N1). */
export const PROPOSAL_ID = /^p_[A-Za-z0-9_-]{22}$/;
export const CHAT_MAX_BODY_BYTES = 256 * 1024;
const MAX_TEXT = 100_000;

const TextBlock = z.object({ type: z.literal("text"), text: z.string().max(MAX_TEXT) }).strip();
// Accepted only so an older client's handoff round-trip doesn't 400; contents are discarded unread.
const ToolUseBlock = z.object({ type: z.literal("tool_use") }).passthrough();
const ToolResultBlock = z.object({ type: z.literal("tool_result") }).passthrough();
const Block = z.discriminatedUnion("type", [TextBlock, ToolUseBlock, ToolResultBlock]);

export const MessageParam = z
  .object({
    role: z.enum(["user", "assistant"]),
    content: z.union([z.string().max(MAX_TEXT), z.array(Block).max(50)]),
  })
  .strict();
export type MessageParamIn = z.infer<typeof MessageParam>;

export const ChatRequest = z
  .object({
    agentId: z.string().regex(AGENT_ID),
    messages: z.array(MessageParam).min(1).max(60),
  })
  .strict()
  .refine((b) => b.messages.length > 0 && b.messages[b.messages.length - 1]?.role === "user", { message: "last message must be from the user" });
export type ChatRequestIn = z.infer<typeof ChatRequest>;

export type TextMessage = { role: "user" | "assistant"; content: string };

/**
 * Keep only user text and assistant text; drop every other block; merge consecutive same-role turns; drop a
 * leading assistant turn (the API needs the first message from the user). Thinking blocks never survive.
 */
export function sanitizeHistory(messages: readonly { role: string; content: unknown }[]): TextMessage[] {
  const out: TextMessage[] = [];
  for (const m of messages) {
    if (m.role !== "user" && m.role !== "assistant") continue;
    let text = "";
    if (typeof m.content === "string") text = m.content;
    else if (Array.isArray(m.content))
      text = m.content
        .filter((b): b is { type: "text"; text: string } => !!b && typeof b === "object" && (b as { type?: unknown }).type === "text" && typeof (b as { text?: unknown }).text === "string")
        .map((b) => b.text)
        .join("\n\n");
    text = text.trim();
    if (!text) continue;
    const last = out[out.length - 1];
    if (last && last.role === m.role) last.content = `${last.content}\n\n${text}`;
    else out.push({ role: m.role, content: text });
  }
  while (out.length && out[0].role !== "user") out.shift();
  return out;
}

// ---------------------------------------------------------------- tool inputs (model output: untrusted)

const RepoPath = z.string().min(1).max(LIMITS.maxPathLength);

export const ProposeInputSchema = z
  .object({
    // Rook R3: the summary becomes the commit message and the proposal title, so no hidden or bidi characters.
    summary: z
      .string()
      .trim()
      .min(1)
      .max(200)
      .refine((s) => !/[\r\n]/.test(s), "one line")
      .refine((s) => !INVISIBLE_CHARS.test(s), "no invisible or bidi characters"),
    files: z
      .array(
        z.object({
          path: RepoPath,
          action: z.enum(["create", "update", "delete"]),
          content: z.string().max(LIMITS.maxFileBytes),
        }).strict(),
      )
      .min(1)
      .max(LIMITS.maxFiles),
  })
  .strict();

export const ReadFileInput = z.object({ path: RepoPath }).strict();
export const ListFilesInput = z.object({ prefix: z.string().max(LIMITS.maxPathLength) }).strict();

// ---------------------------------------------------------------- stored records (re-validated on load)

export const ProposalStatus = z.enum(["pending", "committing", "committed", "rejected", "conflict"]);

export const ProposalRecordSchema = z.object({
  id: z.string().regex(PROPOSAL_ID),
  version: z.literal(1),
  status: ProposalStatus,
  agentId: z.string().regex(AGENT_ID),
  summary: z.string().min(1).max(200).refine((s) => !INVISIBLE_CHARS.test(s)), // Rook R3: a tampered record fails
  files: z
    .array(
      z.object({
        path: RepoPath,
        action: z.enum(["create", "update", "delete"]),
        content: z.string().max(LIMITS.maxFileBytes).optional(),
        baseSha: z.string().regex(/^[0-9a-f]{40}$/).nullable(),
        warnings: z.array(z.string().max(100)).max(20).optional(),
      }),
    )
    .min(1)
    .max(LIMITS.maxFiles),
  baseCommit: z.string().min(1).max(100),
  createdAt: z.string(),
  createdBy: z.string(),
  decidedAt: z.string().optional(),
  decidedBy: z.string().optional(),
  commitSha: z.string().optional(),
  commitUrl: z.string().optional(),
  conflictPaths: z.array(z.string()).optional(),
  conflictReason: z.enum(["file-changed", "branch-moved", "not-applicable"]).optional(),
});
export type ProposalRecord = z.infer<typeof ProposalRecordSchema>;

export const UsageRecordSchema = z.object({
  inputTokens: z.number().nonnegative(),
  outputTokens: z.number().nonnegative(),
  requests: z.number().nonnegative(),
});
export type UsageRecord = z.infer<typeof UsageRecordSchema>;
