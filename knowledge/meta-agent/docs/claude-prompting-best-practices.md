# Claude prompting best practices (for writing agent prompts)

Source: https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/claude-prompting-best-practices (read 2026-11-29)

- **Be clear and direct.** "Think of Claude as a brilliant but new employee who lacks context on your norms and workflows." Key test: "Show your prompt to a colleague with minimal context … If they'd be confused, Claude will be too."
- **Add context.** Explaining "why such behavior is important" gives "more targeted responses."
- **Be specific about the output** format and constraints. Use numbered steps when order matters.
- **Use examples effectively.** Make them "Relevant", "Diverse" and "Structured", wrapped in `<example>` tags.
- **Use XML tags** to separate instructions, context, examples and inputs. Use consistent tag names.
- **Give Claude a role.** "Even a single sentence makes a difference."
- **Tell it what to do, not what not to do.** Instead of "Do not use markdown", say what you want: "smoothly flowing prose paragraphs."
- **Avoid over-emphasis.** Newer models "are also more responsive to the system prompt … they might now overtrigger. The fix is to soften any aggressive language," for example "Use this tool when..." instead of "CRITICAL: You MUST".
- **Parallel tool calls** are native and steerable.
- **Subagent orchestration** is native. Watch for overuse, and give guidance on when subagents are and aren't warranted.

## Checklist for each `.claude/agents/*.md`
- [ ] The first line of the body states the role and the project.
- [ ] Says what the agent owns, which files, and what it must not touch.
- [ ] Gives the reason behind each rule.
- [ ] Defines the output format (our hand-off block).
- [ ] No ALL-CAPS commands.
- [ ] Skills are listed in `skills:`, and each one exists.
- [ ] Passes the agent's eval set before and after any change.
