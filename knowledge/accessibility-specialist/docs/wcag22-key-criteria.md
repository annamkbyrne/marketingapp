# WCAG 2.2: key criteria for this app

Sources (read 2026-11-29):
- https://www.w3.org/TR/WCAG22/
- https://www.w3.org/WAI/WCAG22/Understanding/accessible-authentication-minimum.html
- https://www.w3.org/WAI/WCAG22/Understanding/focus-not-obscured-minimum.html
- https://www.w3.org/WAI/WCAG22/Understanding/target-size-minimum.html

## 2.5.8 Target Size (Minimum), AA (new in 2.2)
"The size of the target for pointer inputs is at least **24 by 24 CSS pixels**." The exceptions:
- **Spacing**: a 24 px circle centered on each undersized target doesn't intersect another target.
- **Equivalent**: the same function is available through a control that meets the size.
- **Inline**: the target sits in a sentence.
- **User agent control**: the size is set by the browser.
- **Essential**: the presentation is essential.

Apple HIG's recommended 44×44 pt is our design target. 24×24 is the floor.

## 2.4.11 Focus Not Obscured (Minimum), AA (new in 2.2)
"When a user interface component receives keyboard focus, the component is not entirely hidden due to author-created content." "Typical types of content that can overlap focused items are sticky footers, sticky headers, and non-modal dialogs." Fix it with "scroll padding so the banner does not overlap other content." Our floating tab bar and top bar need `scroll-padding-top` and `scroll-padding-bottom`.

## 3.3.8 Accessible Authentication (Minimum), AA (new in 2.2)
"A cognitive function test (such as remembering a password or solving a puzzle) is not required for any step in an authentication process unless that step provides at least one of": an **Alternative**, a **Mechanism** to assist, **Object Recognition**, or **Personal Content**.
- Mechanisms that satisfy it: "support for password entry by password managers" and "copy and paste to reduce the cognitive burden of re-typing."
- So the member and admin password fields must allow paste and autofill (`autocomplete="current-password"`, no `onpaste` blocking), and there must be no CAPTCHA without an alternative.

## Other AA criteria we test
1.1.1 non-text content (alt), 1.3.1 info and relationships, 1.4.1 use of color, 1.4.3 contrast (4.5:1), 1.4.4 resize text (200%), 1.4.10 reflow (320 px), 1.4.11 non-text contrast (3:1), 2.1.1 keyboard, 2.4.7 focus visible, 2.5.7 dragging movements, 3.2.6 consistent help, 3.3.7 redundant entry, 4.1.3 status messages.
