# Apple HIG: Typography, contrast and accessibility (visual)

Sources (read 2026-11-29):
- https://developer.apple.com/design/human-interface-guidelines/typography
- https://developer.apple.com/design/human-interface-guidelines/accessibility

## Typography
- iOS/iPadOS text: **default 17 pt, minimum 11 pt**.
- "In general, avoid light font weights … prefer Regular, Medium, Semibold, or Bold font weights. Avoid Ultralight, Thin, and Light font weights."
- SF Pro is the system font on iOS and iPadOS. It's available on Apple devices through the system font stack. Don't ship SF font files on the web: Apple's licence limits them to Apple platforms.
- Dynamic Type: "Make sure your app's layout adapts to all font sizes … Keep text truncation to a minimum as font size increases … Consider adjusting your layout at large font sizes (e.g., using a stacked layout …)." "Maintain a consistent information hierarchy regardless of the current font size."
- "Minimize the number of typefaces you use."

## Contrast (HIG accessibility, uses WCAG AA)
| Text size | Weight | Minimum contrast |
|---|---|---|
| Up to 17 pt | All | 4.5:1 |
| 18 pt | All | 3:1 |
| All | Bold | 3:1 |

"Support larger text sizes … Ideally, give people the option to enlarge text by at least 200 percent."

## Controls
| Platform | Default control size | Minimum |
|---|---|---|
| iOS, iPadOS | 44×44 pt | 28×28 pt |

## Color and motion
- **"Convey information with more than color alone."** Use shapes or icons as well, for example in diffs, errors and status.
- **"Be cautious with fast-moving and blinking animations."** When Reduce Motion is on, reduce automatic and repeating animations. The HIG lists: "Tightening animation springs to reduce bounce effects", "Replacing transitions in x-, y-, and z-axes with fades", "Avoiding animating into and out of blurs".

## Web mapping
- 1 pt on iOS is roughly 1 CSS px. Body text is `1.0625rem` (17 px), and no text goes below `0.6875rem` (11 px).
- Use `font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", system-ui, sans-serif`.
- Size type in `rem` with `clamp()` so the browser's text size setting scales it. On iOS, `font: -apple-system-body` follows Dynamic Type in Safari.
- Tap targets are at least 44×44 CSS px. WCAG 2.5.8's 24×24 is the floor.
- Under `prefers-reduced-motion`, use fades only and never animate blur.
