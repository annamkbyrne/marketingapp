---
name: git-workflow
description: "Branch, commit, merge and resolve conflicts cleanly in this repository. Use when committing, preparing a pull request or handling history."
user-invocable: false
metadata:
  roster-id: S06
  used-by: "orchestrator, netlify-engineer, release-manager"
---
# Git workflow

- `main` deploys to production through Netlify continuous deployment. Treat every push to `main` as a release.
- Work on a branch (`feat/...`, `fix/...`, `docs/...`); open a pull request for changes to `netlify/`, `.claude/`, build config or `package.json`.
- Commit messages: imperative subject under 72 chars, body explaining why. One logical change per commit.
- Never commit secrets, `.env` files or tokens. Never force-push `main`.
- Agent Console commits come from `proposal-approve` via the Git Data API (tree → commit → ref, `force: false`); a moved `main` is a conflict to redo, not to force.
- On merge conflicts: understand both sides, keep both intents, re-run tests.
