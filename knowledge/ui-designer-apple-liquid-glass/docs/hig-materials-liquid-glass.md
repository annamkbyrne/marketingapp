# Apple HIG: Materials and Liquid Glass

Source: https://developer.apple.com/design/human-interface-guidelines/materials (read 2026-11-29)

## What it is (quoted)
- "Apple platforms feature two types of materials: Liquid Glass, and standard materials. Liquid Glass is a dynamic material that unifies the design language across Apple platforms, allowing you to present controls and navigation without obscuring underlying content."
- "Liquid Glass forms a distinct functional layer for controls and navigation elements — like tab bars and sidebars — that floats above the content layer, establishing a clear visual hierarchy between functional elements and content."
- "In contrast to Liquid Glass, the standard materials help with visual differentiation within the content layer."

## Variants (quoted)
- **Regular**: "blurs and adjusts the luminosity of background content to maintain legibility of text and other foreground elements … Use the regular variant when background content might create legibility issues, or when components have a significant amount of text, such as alerts, sidebars, or popovers."
- **Clear**: "highly translucent … Use this variant for components that float above media backgrounds — such as photos and videos."
- Variants change "if people … turn on accessibility settings that reduce transparency or increase contrast in the interface."

## Best practices (quoted headings, paraphrased detail)
- **"Don't use Liquid Glass in the content layer."** Use standard materials for content-layer elements such as app backgrounds. Exception: transient controls (sliders, toggles) take on glass while being activated.
- **"Use Liquid Glass effects sparingly."** Overuse "can provide a subpar user experience by distracting from that content. Limit these effects to the most important functional elements in your app."
- **"Only use clear Liquid Glass for components that appear over visually rich backgrounds."** If the content underneath is bright, "consider adding a dark dimming layer of 35% opacity."
- Standard materials: **"Choose materials and effects based on semantic meaning and recommended usage"**, not the color they seem to give.
- **"Help ensure legibility by using vibrant colors on top of materials."**
- "Thicker materials, which are more opaque, can provide better contrast for text … Thinner materials … help people retain their context."

## What this means for The Solo Journal (web)
| HIG rule | Our web rule |
|---|---|
| Glass is the controls/navigation layer | Glass only on the tab bar, top bar, sheets, toasts. Article and lesson text sits on solid surfaces. |
| Regular variant for text-heavy components | Default `--material-regular` (strong blur + tint) for bars and sheets. |
| Clear variant only over rich media; 35% dim if bright | `--material-clear` only over hero images or video, with a `rgb(0 0 0 / .35)` dim layer when the image is bright. |
| Respond to Reduce Transparency / Increase Contrast | `@media (prefers-reduced-transparency: reduce)` and `(prefers-contrast: more)` switch to solid surfaces. |
| Use sparingly | At most two glass layers on screen at once. |
