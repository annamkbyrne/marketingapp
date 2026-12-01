// Library enhancement: type filter chips, Pagefind search, "Saved for offline" badges. The page works without this file.
const tools = document.getElementById("library-tools");
const list = document.getElementById("library-list");
if (tools && list) {
  tools.hidden = false;
  const q = document.getElementById("library-q");
  const hint = document.getElementById("library-hint");
  const status = document.getElementById("live-status");
  const empty = document.getElementById("library-empty");
  const cards = [...list.querySelectorAll(".card")];
  let type = "all";
  let hits = null; // null = no search; otherwise ordered array of slugs
  let pagefind = null;
  let timer = 0;

  const render = () => {
    let shown = 0;
    if (hits) hits.forEach((slug) => { const c = cards.find((x) => x.dataset.slug === slug); if (c) list.append(c); });
    for (const c of cards) {
      const ok = (type === "all" || c.dataset.type === type) && (!hits || hits.includes(c.dataset.slug));
      c.hidden = !ok;
      if (ok) shown++;
    }
    empty.hidden = shown !== 0;
    status.textContent = shown === 1 ? "1 result" : `${shown} results`;
  };

  tools.addEventListener("submit", (e) => e.preventDefault());
  tools.addEventListener("change", (e) => { if (e.target.name === "type") { type = e.target.value; render(); } });

  // Home and footer links open /library/?type=training with that tag already selected. Unknown values fall back to All.
  // render() announces the count once through #live-status.
  const wanted = new URLSearchParams(location.search).get("type");
  const radio = wanted && wanted !== "all" ? tools.querySelector(`input[name="type"][value="${CSS.escape(wanted)}"]`) : null;
  if (radio) { radio.checked = true; type = radio.value; render(); }

  document.getElementById("library-clear")?.addEventListener("click", () => {
    q.value = ""; hits = null; type = "all";
    tools.querySelector('input[name="type"][value="all"]').checked = true;
    render();
    q.focus();
  });

  let loading = null;
  const load = () => (loading ||= start());
  const start = async () => {
    hint.textContent = "Getting search ready...";
    try {
      pagefind = await import(/* @vite-ignore */ "/pagefind/pagefind.js");
      await pagefind.init();
      hint.textContent = "";
    } catch {
      hint.textContent = "Search isn't working right now. Try again, or browse the list below.";
      pagefind = null;
      loading = null; // allow a retry
    }
    return pagefind;
  };
  // Warm up the index on the first touch or focus, so the first search isn't slow on a poor connection.
  for (const ev of ["pointerdown", "touchstart", "focus"]) q.addEventListener(ev, load, { once: true, passive: true });
  q.addEventListener("input", () => {
    clearTimeout(timer);
    timer = setTimeout(async () => {
      const term = q.value.trim();
      if (!term) { hits = null; render(); return; }
      const pf = await load();
      if (!pf) return;
      const res = await pf.search(term);
      const data = await Promise.all(res.results.slice(0, 50).map((r) => r.data()));
      hits = data.map((d) => (new URL(d.url, location.origin).pathname.match(/^\/library\/([^/]+)\/$/) || [])[1]).filter(Boolean);
      render();
    }, 250);
  });

  // Saved-for-offline badges (resources saved through the service worker live in the "downloads" cache).
  if ("caches" in window) {
    caches.open("downloads").then(async (cache) => {
      const keys = await cache.keys();
      const saved = new Set(keys.map((r) => new URL(r.url).pathname));
      for (const c of cards) if (c.dataset.file && saved.has(c.dataset.file)) c.querySelector(".saved-badge").hidden = false;
    }).catch(() => {});
  }
}
