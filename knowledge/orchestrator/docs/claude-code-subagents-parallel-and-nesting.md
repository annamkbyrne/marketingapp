# Claude Code: running subagents in parallel, nesting, hand-offs

Sources (read 2026-11-29):
- https://code.claude.com/docs/en/sub-agents
- https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices (Subagent orchestration, Parallel tool calling)

## Facts from the subagent docs
- A subagent's body "replaces the default Claude Code system prompt". It gets only its own prompt plus basic environment details, **not this conversation**. So every delegation must carry the full context the expert needs.
- **Spawning**: "If you omit `Agent` from the `tools` list entirely, the agent can't spawn any subagents." In this repo only you (the orchestrator) have `Agent`, so every hand-off goes through you.
- `tools: Agent(worker, researcher)` is an allow-list "only to an agent running as the main thread with `claude --agent`". In a subagent definition, "any type list inside the parentheses is ignored."
- **Depth**: "By default, a subagent can spawn subagents of its own, up to three layers below the main conversation." Main → orchestrator → expert is two layers, which is fine.
- **Waiting**: "By default the spawning subagent waits for each nested subagent's report." In an interactive session, "only the top-level subagent's summary returns to you."
- **Foreground vs background**: "Foreground subagents block the main conversation until complete … Background subagents run concurrently." By default, custom subagents spawned from the main conversation "already start in the background".
- Parallel research is a documented pattern: "Research the authentication, database, and API modules in parallel using separate subagents."
- `maxTurns`: when reached, the output is "marked as partial, and Claude can resume the subagent to continue."

## Facts from the prompting guide
- "Claude's latest models run independent tool calls in parallel." Sending several Agent calls in one message is how experts run at the same time.
- Watch for overuse: "Use subagents when tasks can run in parallel, require isolated context, or involve independent workstreams that don't need to share state. For simple tasks, sequential operations, single-file edits, or tasks where you need to maintain context across steps, work directly rather than delegating." As orchestrator you never edit files, but don't split a task more finely than the work needs.

## How to apply them
1. Build the dependency graph first. Everything with no unmet dependency goes out **in one message**.
2. Each brief is self-contained: goal, files and doc sections to read, outputs of earlier tasks (pasted or summarized), the done-when condition, the reviewer, and the hand-off format.
3. Read each report's `Needs:` lines and dispatch them in the next parallel wave.
4. A partial result (`maxTurns`) gets resumed or re-briefed. It never gets marked done.
