# Installability: MDN and web.dev

Sources (read 2026-11-29):
- https://developer.mozilla.org/en-US/docs/Web/Progressive_web_apps/Guides/Making_PWAs_installable
- https://web.dev/articles/install-criteria
- https://developer.mozilla.org/en-US/docs/Web/API/Window/beforeinstallprompt_event

## Requirements (MDN)
- "For a web app to be a PWA it must be installable, and for it to be installable it must include a manifest." Use `<link rel="manifest" href="manifest.json" />`. "If the PWA has more than one page, every page must reference the manifest in this way."
- Chromium requires these manifest members: `name` or `short_name`; `icons` with a **192px and a 512px** icon; `start_url`; `display` and/or `display_override`; `prefer_related_applications` must be `false` or absent.
- It must be served over `https`, or from `localhost`/`127.0.0.1` in development. MDN: "This is a more stringent requirement than secure context."
- A service worker isn't required for installability, but "many PWAs use service workers to provide an offline experience."

## Chrome criteria (web.dev)
Chrome fires `beforeinstallprompt` only when:
- the app is not already installed;
- the user has "clicked or tapped on the page at least once" and "spent at least 30 seconds viewing the page", at any time;
- it is served over HTTPS;
- the manifest has `short_name` or `name`, 192px and 512px icons, `start_url`, `display` set to `fullscreen`, `standalone`, `minimal-ui` or `window-controls-overlay`, and `prefer_related_applications` absent or `false`.

## Platform behavior (MDN)
- Android: "the only browsers that install PWAs as WebAPKs are: Chrome on devices with Google Mobile Services (GMS), and Samsung Internet on Samsung devices." Other browsers add a browser-badged home screen shortcut.
- iOS: "On iOS 16.4 and later, PWAs can be installed from the Share menu in Safari, Chrome, Edge, Firefox, and Orion." On 16.3 and earlier, Safari only.
- Custom install UI with `beforeinstallprompt`: **"This is not supported on iOS."**
- `description` and `screenshots` show in the install prompt "on Android only".

## beforeinstallprompt (MDN)
"fires when the browser has detected that a website can be installed." Support: **no support in Firefox, Safari, Firefox for Android, Safari on iOS.**
```js
let installPrompt = null;
const installButton = document.querySelector("#install");
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();
  installPrompt = event;
  installButton.removeAttribute("hidden");
});
installButton.addEventListener("click", async () => {
  if (!installPrompt) return;
  const result = await installPrompt.prompt();
  console.log(`Install prompt was: ${result.outcome}`);
  installPrompt = null;
  installButton.setAttribute("hidden", "");
});
```

## Testing (from our research)
- Lighthouse 12 removed the PWA category. Check Chrome DevTools → Application → Manifest → **Installability**.
- An app that is already installed never prompts again. Test in a fresh profile.
