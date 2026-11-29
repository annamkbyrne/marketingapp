// Worked example: register the service worker, custom install button (Android/Chromium), iOS hint.
// MDN: beforeinstallprompt is not supported in Safari/iOS, so iOS users get written instructions.
if ("serviceWorker" in navigator) navigator.serviceWorker.register("sw.js");

const installButton = document.querySelector("#install");
let installPrompt = null;
window.addEventListener("beforeinstallprompt", (event) => {
  event.preventDefault();          // keep the browser from showing its own UI now
  installPrompt = event;           // save it for our button
  installButton.hidden = false;
});
installButton.addEventListener("click", async () => {
  if (!installPrompt) return;
  const { outcome } = await installPrompt.prompt();
  installPrompt = null;
  installButton.hidden = true;
  document.body.dataset.installOutcome = outcome;
});
window.addEventListener("appinstalled", () => { installButton.hidden = true; });

const isIOS = /iPhone|iPad|iPod/.test(navigator.userAgent);
const standalone = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
if (isIOS && !standalone) document.querySelector("#ios-hint").hidden = false;
