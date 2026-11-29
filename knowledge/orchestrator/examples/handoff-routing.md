# Example: routing a hand-off between experts (what good looks like)

## 1. An expert's report ends with a hand-off block
From `agent-console-engineer`, after building `proposal-approve.mts`:
```
Status: partial
Changed: netlify/functions/proposal-approve.mts, netlify/functions/_lib/github.ts, tests/approve.test.mts
Verified: npm test → 14 passed (mocked GitHub); not verified against a real repo
Open items: diff view UI for proposals
Needs: security-expert: review approve path (allow-list re-check, 409 on double approve, force:false)
Needs: ux-designer-apple-hig: flow for the conflict state ("main moved, ask the agent to redo")
```

## 2. The orchestrator dispatches both needs at once (one message, two Agent calls)
**To `security-expert`:**
> Review the Agent Console approve path. Files: `netlify/functions/proposal-approve.mts`, `netlify/functions/_lib/github.ts`, `netlify/functions/_lib/allowlist.ts`. Governing doc: `docs/04-agent-console.md` §4.4. Your notes in `knowledge/security-expert/` cover the allow-list and the GitHub token scopes.
>
> Check:
> - every path is re-validated from the stored proposal;
> - a second approve returns 409;
> - the ref update uses `force: false`;
> - no token appears in logs or errors.
>
> **Done when:** you've listed your findings by severity, or signed off with exactly what you checked. Report back in the hand-off format.

**To `ux-designer-apple-hig` (Wren):**
> Design the "conflict" state for a proposal. It happens when `main` changed after the agent proposed, and the owner needs to ask the agent to redo the proposal. Context: `docs/04` §4.4, step 4 and step 7. Existing Console flows: `knowledge/ux-designer-apple-hig/examples/console-approve-flow.md`.
>
> **Done when:** the spec covers the message, the actions (Ask agent to redo, Discard), focus handling and screen-reader text. Hand it to agent-console-engineer through me.

## 3. When the reports come back
- Blocking security finding → send it to `agent-console-engineer` with the exact fix. Re-run security review after.
- Wren's spec → send it to `agent-console-engineer` with the spec file path.
- Only when both are closed: mark the "Approve path" task done and move on to the release gate.

## Anti-patterns (don't)
- Telling the security expert "look at the approve stuff" with no files, no doc section and no done-when.
- Running Wren and the security review one after the other when neither needs the other.
- Marking a task done because the engineer said "should work", without the `Verified:` line.
