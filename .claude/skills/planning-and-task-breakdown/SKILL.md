---
name: planning-and-task-breakdown
description: "Split a goal for The Solo Journal into tasks with an owner agent, order, dependencies and done criteria. Use when starting a feature, phase or multi-agent piece of work."
user-invocable: false
metadata:
  roster-id: S01
  used-by: "orchestrator, meta-agent, software-architect"
---
# Planning and task breakdown

## Steps
1. Restate the goal in one sentence and the fixed constraint: static front end + Netlify Functions for Claude and GitHub calls, no other servers.
2. List the deliverables (files, pages, functions, docs) and the doc sections that govern them (`docs/01`–`05`, `docs/expert-roster.md`).
3. Break into tasks small enough for one agent to finish in one delegation (roughly one file group or one decision).
4. For each task record: **owner agent**, **inputs** (docs, files, prior outputs), **output**, **done when** (a checkable condition: test passes, file exists, reviewer signs off), **depends on**.
5. Mark tasks with no dependency between them as **parallel**: they can be dispatched together.
6. Put reviews in the plan as tasks (security-expert for functions/auth, accessibility-specialist for UI, qa-engineer for tests).
7. Re-plan when a task returns a blocker; don't let work queue behind an unanswered question.

## Task template
```
T<n>: <verb> <object>
owner: <agent-name>   depends on: T<a>, T<b> | none   parallel group: <letter>
inputs: <docs/files>
output: <files or decision>
done when: <checkable condition>
```
