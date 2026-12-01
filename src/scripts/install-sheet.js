// Install sheet: opens dialog#install-sheet from any [data-open-install-sheet] button (footer, Home band, iOS hint).
// Pip's pwa.js decides which buttons are visible; this file only opens and closes the dialog. Page works without it
// (the buttons stay hidden without JS). Focus returns to the opener on close (native <dialog> behaviour).
const sheet = document.getElementById("install-sheet");
if (sheet && typeof sheet.showModal === "function") {
  document.addEventListener("click", (e) => {
    const t = e.target instanceof Element ? e.target : null;
    if (!t) return;
    if (t.closest("[data-open-install-sheet]")) { sheet.showModal(); return; }
    if (t.closest("[data-close-install-sheet]")) { sheet.close(); return; }
    if (e.target === sheet) sheet.close(); // tap on the scrim
  });
}
