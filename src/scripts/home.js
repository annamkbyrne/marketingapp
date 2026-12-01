// Home enhancement (page works without it):
//  1. "Continue where you left off": item pages store the last opened training slug on this device (sj-last-lesson).
//     If it matches a lesson that still exists, show that card and hide "Start here". Never both.
//  2. "Not now" in the Get the app band: move focus to the #ready-title heading and announce it (flows 1.1a).
const block = document.getElementById("continue-block");
const start = document.getElementById("start-block");
if (block) {
  let slug = "";
  try { slug = localStorage.getItem("sj-last-lesson") || ""; } catch { /* storage blocked: Start here stays */ }
  const card = slug ? [...block.querySelectorAll("[data-continue-slug]")].find((c) => c.dataset.continueSlug === slug) : null;
  if (card) {
    card.hidden = false;
    block.hidden = false;
    if (start) start.hidden = true;
  }
}

const status = document.getElementById("home-status");
document.addEventListener("click", (e) => {
  if (!(e.target instanceof Element) || !e.target.closest("[data-install-dismiss]")) return;
  document.getElementById("ready-title")?.focus();
  if (status) status.textContent = "Okay. We won't ask again for two weeks.";
});
