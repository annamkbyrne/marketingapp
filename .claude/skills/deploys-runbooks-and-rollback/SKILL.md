---
name: deploys-runbooks-and-rollback
description: "Run Netlify deploys, Deploy Previews and rollbacks, and write runbooks the owner can follow. Use when shipping, when a deploy fails, or when writing operational guides."
user-invocable: false
metadata:
  roster-id: S39
  used-by: "netlify-engineer, technical-writer, release-manager"
---
# Deploys, runbooks and rollback

- Production = `main` via Netlify continuous deployment. Every push (including console Approves) builds and deploys; a failed build leaves the previous deploy live.
- Pull requests get Deploy Previews: check them before merging.
- Rollback: Netlify → Deploys → pick the last good deploy → Publish deploy. Then fix forward with a new commit and re-enable auto publishing if it was locked.
- After each deploy: smoke-test Home, a library page, a download, login, the console agent list.
- Owner runbooks in `docs/guides/`: set env vars (Functions scope, secret), create/rotate the GitHub token, rotate passwords, use the console, roll back. Numbered steps, one action each.
- Build hooks are secrets; only needed if continuous deployment is off.
