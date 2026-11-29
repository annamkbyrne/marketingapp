# GitHub fine-grained personal access tokens

Sources (read 2026-11-29):
- https://docs.github.com/en/authentication/keeping-your-account-and-data-secure/managing-your-personal-access-tokens
- https://docs.github.com/en/rest/authentication/permissions-required-for-fine-grained-personal-access-tokens
- https://docs.github.com/en/rest/repos/contents
- https://docs.github.com/en/rest/using-the-rest-api/rate-limits-for-the-rest-api

## Creating one (GitHub docs, steps condensed)
Go to Settings → Developer settings → Personal access tokens → **Fine-grained tokens** → Generate new token. Then:
- **Expiration**: choose one. "Infinite lifetimes are allowed but may be blocked by a maximum lifetime policy."
- **Resource owner**: "The token will only be able to access resources owned by the selected resource owner."
- **Repository access**: "choose the minimal repository access that meets your needs." Pick **Only select repositories**. Note: "Tokens always include read-only access to all public repositories on GitHub."
- **Permissions**: "choose the minimal permissions necessary for your needs." Each REST reference page states which permission an endpoint needs.

## Permissions for the endpoints we call
| Endpoint | Permission listed |
|---|---|
| `GET /repos/{o}/{r}/contents/{path}` | Contents: read |
| `PUT /repos/{o}/{r}/contents/{path}` | Contents: write (the page also lists Contents + **Workflows**: write) |
| `GET /repos/{o}/{r}/git/trees/{sha}` | Contents: read |
| `POST /repos/{o}/{r}/git/trees` | Contents: write |
| `POST /repos/{o}/{r}/git/commits` | Contents: write |
| `GET /repos/{o}/{r}/git/ref/{ref}` | Contents: read |
| `PATCH /repos/{o}/{r}/git/refs/{ref}` | Contents: write (the page also lists Contents + **Workflows**: write) |
| `GET /repos/{o}/{r}` | Metadata: read |

The pages list **Workflows: write** as an extra permission on the endpoints that can change files and move branches. Workflows is the permission GitHub requires for changes to files under `.github/workflows/`. **We do not grant Workflows**, so the token can't create or change CI. Verify this on a test branch when the token is created: a commit that adds `.github/workflows/x.yml` must be refused, and a commit to `content/` must succeed.

## Rate limits
Authenticated requests "count towards your personal rate limit of **5,000 requests per hour**."

## Our settings
| Setting | Value |
|---|---|
| Repository access | Only `annamkbyrne/marketingapp` |
| Permissions | Contents: read and write; Metadata: read (mandatory) |
| Not granted | Workflows, Actions, Administration, Secrets, Pull requests |
| Expiry | 90 days; owner calendar reminder |
| Storage | `GITHUB_TOKEN` env var, Functions scope, secret |
