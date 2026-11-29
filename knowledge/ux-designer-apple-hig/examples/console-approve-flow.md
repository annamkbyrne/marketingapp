# Flow spec: review and approve an agent's proposal (Agent Console)

**User:** the owner, often on a phone between client calls. Not a developer.
**Goal:** know exactly what will change on the site, then approve it or send it back, safely.
**HIG basis:**
- **"Provide an alternative to the Done button"**, so Approve always comes paired with Cancel.
- Use a full-screen view for long content (the diff). A sheet is only for the short confirmation.
- One sheet at a time.

## Flow
1. **Chat**: the agent finishes. A card appears: "content-editor proposed 2 changes · Review." The status region announces "Proposal ready."
2. **Review** (full screen, pushed onto the stack with a Back button):
   - Summary line, the agent's name, and the time.
   - A file list, where each row shows the path, "New" or "Changed", and lines added and removed, as text.
   - The diff per file: lines marked "+" and "−", plus visually hidden "added" and "removed" text. Never color alone.
   - The bottom bar holds **Send back** and **Approve…**. Both are 44 px high and kept clear of the home indicator.
3. **Confirm** (medium-detent sheet):
   - Title "Approve and publish?"
   - Body: "2 files will be committed to the site. The site redeploys in about a minute. You can roll back from Netlify."
   - Buttons **Cancel** and **Approve and commit 2 files**.
4. **Result**:
   - Toast "Committed. Deploying…", with a link "View commit".
   - The card in chat updates to "Published ✓".

## States
| State | Message | Actions |
|---|---|---|
| Conflict (main changed) | "The site changed since this was proposed. Ask content-editor to redo it." | Ask agent to redo · Discard |
| Rejected path | "This proposal touches files agents can't change." | Discard |
| Already approved | "This was already published." | View commit |
| Offline | "You're offline. Approving needs a connection." | Approve is disabled, with the reason given in text |
| Session expired | "Please log in again. Your proposal is saved." | Log in |

## Rules
- Approve is never the default focus. Focus starts on the summary heading.
- No one-tap approve from chat. Approving always goes through the review screen.
- After the sheet closes, focus returns to the result message.
