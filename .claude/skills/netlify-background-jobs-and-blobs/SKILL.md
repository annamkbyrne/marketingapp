---
name: netlify-background-jobs-and-blobs
description: "Run long agent jobs in Netlify background functions with resumable state in Netlify Blobs. Use when work may exceed 60 seconds or needs stored state."
user-invocable: false
metadata:
  roster-id: S13
  used-by: "software-architect, api-integration-expert, security-expert, agent-console-engineer, netlify-engineer"
---
# Background jobs and Netlify Blobs

## Blobs
- `getStore({ name, consistency: "strong" })` for sessions, jobs, proposals, usage (default eventual consistency can lag up to 60 s).
- Keys ≤ 600 bytes, no leading `/`; metadata ≤ 2 KB; object ≤ 5 GB. Optimized for frequent reads, infrequent writes.

## Job pattern (`docs/04` §4.3)
1. `agent-job` (admin) creates `jobs/<id>` `{status: queued, messages, attempts: 0}` and calls the background function with `x-internal-secret`.
2. Background function verifies the secret (timing-safe), sets `running`, `attempts++`, runs the loop with a 13-minute deadline.
3. Save conversation + a short progress event **after every model turn**.
4. Finish `done` (with `proposalId`), or `paused` at deadline (owner can Continue), or `error` after 3 attempts.
5. Netlify retries failures after 1 then 2 minutes: resume from the saved turn; proposals keyed by job, so retries overwrite, never duplicate. Nothing commits without Approve.
6. Client polls `GET /api/jobs/:id` every 2-3 s, backing off to 10 s.
