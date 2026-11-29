# Apple HIG: Accessibility rules that shape flows

Source: https://developer.apple.com/design/human-interface-guidelines/accessibility (read 2026-11-29)

- **"Offer sufficiently sized controls."** iOS/iPadOS: default **44×44 pt**, minimum 28×28 pt.
- **"Support larger text sizes."** "Ideally, give people the option to enlarge text by at least 200 percent." Flows must still work at 200% text: stack layouts, don't truncate the primary action.
- **"Convey information with more than color alone."** Every state (error, success, added/removed in a diff) needs a word or a shape as well as a color.
- **"Be cautious with fast-moving and blinking animations."** Respect Reduce Motion: "Replacing transitions in x-, y-, and z-axes with fades".
- Contrast: WCAG AA (4.5:1 up to 17 pt, 3:1 at 18 pt or bold).

## Flow checklist
- [ ] Primary action reachable with one thumb (bottom half of the screen) and at least 44×44.
- [ ] Every screen has empty, loading, error and offline states.
- [ ] Works at 200% text without hiding the primary action.
- [ ] No state conveyed by color alone.
- [ ] Motion is optional: the flow makes sense with fades only.
- [ ] Back always returns to where the user came from. Sheets don't stack.
