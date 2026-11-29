# Releases on Netlify: deploys, rollback, locking

Source: https://docs.netlify.com/deploy/manage-deploys/manage-deploys-overview/ (read 2026-11-29)

## Facts
- Every push to `main` (including an Agent Console Approve) builds and, with auto publishing on, publishes. A failed build doesn't replace the live deploy.
- **Rollback**: open the detail page of any successful earlier deploy and click **Publish deploy**. "This doesn't trigger a new deploy but instead publishes a previous atomic deploy … Rollbacks are instantaneous."
- **Caution**: "If your Netlify site is connected to a Git repository and has auto publishing turned on, any new Git-triggered production deploys will overwrite the previously rolled back version."
- **Lock** (Deploys list → Lock to stop auto publishing): new deploys still build but aren't published. Unlock to resume.
- **Cancel** a running deploy from its detail page. **Retry** builds from the HEAD of the branch, optionally clearing the cache.
- Deploy retention is 30 days (90 on paid plans). The published deploy and the latest successful production and branch deploys are always kept.

## Incident procedure
1. Roll back: publish the last good deploy.
2. **Lock** auto publishing, so the next Approve or merge doesn't re-publish the broken state.
3. Fix forward on a branch and check its Deploy Preview.
4. Merge, confirm the new deploy, then **Unlock**.
5. Record it: what broke, deploy ids, time to roll back, the fix commit.
