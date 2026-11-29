---
name: agent-evaluation
description: "Measure how well each agent performs and test prompt, tool and model changes before keeping them. Use when an agent underperforms or before changing an agent file."
user-invocable: false
metadata:
  roster-id: S09
  used-by: "meta-agent"
---
# Agent evaluation

1. Keep `evals/agents/<agent>.md`: 5-10 representative tasks per agent, each with the expected output or a rubric of 3-6 checkable criteria.
2. Before changing an agent, run its tasks and score them (pass/fail per criterion). Record the baseline.
3. Change one thing (prompt section, tool, skill, model). Re-run. Keep the change only if the score holds or improves and cost doesn't jump without reason.
4. Record in the roster changelog: agent, change, before/after score, date.
5. Include failure cases from real use (console transcripts the owner flags, review findings).
6. Never evaluate with real secrets or by pushing to `main`; evals run on branches or locally.
