// /book/ offline handling (enhancement; the page works without it).
// While offline, the booking link gets aria-disabled="true", a click is ignored, and the note under it says so.
// Back online it is enabled again. Changes are announced once through #book-status.
// navigator.onLine is a hint only; the browser's own error page is the real failure.
const ctas = [...document.querySelectorAll("[data-book-cta]")];
const notes = [...document.querySelectorAll("[data-book-note]")];
const status = document.getElementById("book-status");
const OFFLINE_NOTE = "You're offline. This link needs internet.";
const BACK_ONLINE = "You're back online.";

function apply(online, announce) {
  for (const a of ctas) {
    if (online) a.removeAttribute("aria-disabled");
    else a.setAttribute("aria-disabled", "true");
  }
  for (const n of notes) {
    if (!n.dataset.onlineText) n.dataset.onlineText = n.textContent;
    n.textContent = online ? n.dataset.onlineText : OFFLINE_NOTE;
  }
  if (announce && status) status.textContent = online ? BACK_ONLINE : OFFLINE_NOTE;
}

document.addEventListener("click", (e) => {
  const a = e.target instanceof Element ? e.target.closest("[data-book-cta]") : null;
  if (a && a.getAttribute("aria-disabled") === "true") e.preventDefault();
});
window.addEventListener("offline", () => apply(false, true));
window.addEventListener("online", () => apply(true, true));
if (!navigator.onLine) apply(false, false);
