# Flow spec: Save a download for offline

**User:** a client on their phone, often about to lose signal (train, plane, gym).
**Goal:** open a worksheet later without internet.
**HIG basis:** tab bar navigation (Downloads tab); one sheet at a time; feedback for every action; at least 44 × 44 targets.

## Entry points
1. The **Downloads** tab, from the list of resources.
2. A resource card inside an article or training (`used_in`).

## Happy path
| Step | Screen | User does | System shows |
|---|---|---|---|
| 1 | Downloads | Taps "Pricing worksheet, PDF, 240 KB" | Resource detail page |
| 2 | Resource detail | Taps **Save for offline** | The button changes to "Saving…" with progress |
| 3 | — | — | A toast: "Saved. Opens without internet." The button becomes **Saved ✓ · Remove** |
| 4 | Later, offline | Opens Downloads | Saved items appear first, with an offline badge (icon plus the text "Offline") |

## States
| State | What the user sees | Actions |
|---|---|---|
| Empty (nothing saved) | "Save worksheets here to use them without internet." | Link to Library |
| Saving | Button label "Saving…", disabled; the status region announces "Saving Pricing worksheet" | Cancel |
| Saved | "Saved ✓" plus **Remove** | Open, Remove |
| Not enough space | "Your phone is out of space for offline files. Remove a saved file and try again." | Manage saved files |
| Offline, not saved | Card dimmed with text "Needs internet" (not color alone) | None. The tap explains why |
| Error | "Couldn't save. Check your connection and try again." | Try again |

## Rules
- **Remove** asks for confirmation only if the file was opened in the last 24 hours. Otherwise it removes right away and shows an **Undo** toast.
- No sheet opens during saving. A toast confirms instead, so sheets never stack.
- Works at 200% text: the button label wraps, and it's never truncated.
- With Reduce Motion on, the progress shows as text only, with no animation.

## Hand-off
- `mobile-pwa-expert`: the `downloads` cache and the quota error.
- `frontend-engineer`: the components and states.
- `accessibility-specialist`: review.
