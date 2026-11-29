---
name: technical-writing-and-adrs
description: "Write specs, architecture decision records and docs that other agents and the owner can act on. Use when recording a decision, writing a spec, or updating docs/."
user-invocable: false
metadata:
  roster-id: S03
  used-by: "orchestrator, meta-agent, software-architect, security-expert, technical-writer"
---
# Technical writing and decision records

## Style
- Short sentences, plain words, active voice. Lead with the answer.
- One idea per paragraph; tables for comparisons; numbered steps for procedures.
- Cite the doc section or official page a claim depends on. Date anything that can change (limits, prices).

## ADR format (`docs/adr/NNNN-title.md`)
```
# NNNN. <decision title>
Date: YYYY-MM-DD   Status: proposed | accepted | superseded by NNNN
## Context      (the problem and constraints, 3-6 lines)
## Decision     (what we do, in one paragraph)
## Consequences (good, bad, follow-ups)
## Alternatives considered (one line each, with why not)
```

## Keeping docs current
- When a decision changes, update the doc that states it and add a line to its changelog or to `CHANGELOG.md`.
- `docs/README.md` is the index; add new docs there.
