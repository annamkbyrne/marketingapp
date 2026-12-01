// Item page enhancement: Back button, reflection notes saved on this device, reveal "Save for offline". Page works without it.
const back = document.querySelector("[data-back]");
if (back) {
  back.addEventListener("click", (e) => {
    let sameSite = false;
    try { sameSite = !!document.referrer && new URL(document.referrer).origin === location.origin; } catch {}
    if (sameSite && history.length > 1) { e.preventDefault(); history.back(); }
  });
}

const note = document.querySelector("[data-reflection]");
if (note) {
  const key = `sj-reflection:${note.dataset.reflection}`;
  note.hidden = false;
  const hint = document.querySelector("[data-reflection-hint]");
  try {
    note.value = localStorage.getItem(key) || "";
    if (hint) hint.hidden = false;
    note.addEventListener("input", () => localStorage.setItem(key, note.value));
  } catch { /* storage blocked: the box still works for this visit */ }
}

if ("serviceWorker" in navigator) {
  for (const b of document.querySelectorAll("[data-save-offline]")) b.hidden = false;
}

// Remember the last opened training lesson on this device, for the Home "Continue where you left off" card.
const lesson = document.querySelector("[data-last-lesson]");
if (lesson) {
  try { localStorage.setItem("sj-last-lesson", lesson.dataset.lastLesson); } catch { /* storage blocked: Home shows Start here */ }
}
