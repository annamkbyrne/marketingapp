# Apple HIG: Tab bars and sheets

Sources (read 2026-11-29):
- https://developer.apple.com/design/human-interface-guidelines/tab-bars
- https://developer.apple.com/design/human-interface-guidelines/sheets

## Tab bars (quoted)
- **"Use a tab bar to support navigation, not to provide actions."** For actions on the current view, "use a toolbar instead."
- **"Make sure the tab bar is visible when people navigate to different sections of your app.** If you hide the tab bar, people can forget which area of the app they're in. The exception is when a modal view covers the tab bar."
- **"Use the appropriate number of tabs …** it's generally easier to navigate among fewer tabs."
- **"Include tab labels to help with navigation.** … Use single words whenever possible."
- "Prefer filled symbols or icons for consistency with the platform."
- **"Use a badge to indicate that critical information is available.** … Reserve badges for critical information."
- "A tab bar floats above content at the bottom of the screen. Its items rest on a Liquid Glass background that allows content beneath to peek through."

## Sheets (quoted)
- **"Display only one sheet at a time from the main interface."** "If something people do within a sheet results in another sheet appearing, close the first sheet before displaying the new one."
- **"Provide an alternative to the Done button.** If you provide a Done button, always pair it with a Cancel button … or a Back button."
- **"In an iPhone app, consider supporting the medium detent to allow progressive disclosure."** Don't use it when the content works best at full height, such as compose sheets.
- **"Include a grabber in a resizable sheet."** It also works with VoiceOver.
- **"Support swiping to dismiss a sheet.** … If people have unsaved changes … use an action sheet to let them confirm."
- **"For complex or prolonged user flows, consider alternatives to sheets"**, for example a full-screen modal.

## Applied to The Solo Journal
- **Tabs**: Home · Library · Downloads · Search. Labels are single words, icons are filled, and the bar shows on every top-level screen. Search is a destination, not an action.
- **Badge**: only on Downloads when a saved file has an update. Never for "new posts".
- **Sheets**: Filters (medium detent), Install hint (medium), Approve confirmation in the Console (full height, with Cancel paired with "Approve and commit"). The diff review is a full-screen view, because it's long.
- **No stacked sheets.** For example, "Save for offline" inside a sheet closes the sheet and then shows a toast.
- The web has no native swipe-to-dismiss. Use a `<dialog>` with a visible Close button, Escape to close, and focus returned to the trigger.
