/*
 * The Solo Journal: PWA enhancement (register service worker, install UI, update toast).
 * Load on every page:  <script src="/scripts/pwa.js" defer></script>   (external file: CSP script-src 'self')
 *
 * Every page (via the layout) must include:
 *   <head>
 *     <link rel="manifest" href="/manifest.webmanifest">
 *     <link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png">
 *     <meta name="theme-color" media="(prefers-color-scheme: light)" content="#fffdf9">
 *     <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0f0e13">
 *     <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
 *   </head>
 *   Install elements (all optional; every element that matches is handled, so Home and the footer can each have their own):
 *     [data-install-button]    Real <button>. Shown only when the browser can install (Android/Chromium, after
 *                              beforeinstallprompt, not standalone, online). Click calls prompt(). Hidden after use/install.
 *     [data-install-how]       "How to install" link or text. Bare attribute: shown whenever the app is not installed
 *                              (opening the sheet is the markup's job). data-install-how="ios": shown only on
 *                              iPhone/iPad, not standalone, not dismissed (Home band "Show me how").
 *     [data-install-fallback]  "Browse the library". Shown only when NO install action is possible (installed, dismissed,
 *                              offline, or no install route). Never shown next to an install action.
 *     [data-ios-hint]          In-flow iOS hint (under the header). Shown on iPhone/iPad, not standalone, not dismissed, and NOT on "/"
 *                              (the Home band replaces it there). Dismiss with a [data-dismiss] button inside it.
 *     [data-install-dismiss]   Any button, anywhere ("Not now"). Remembers the dismissal for 14 days (localStorage),
 *                              hides the iOS hint and updates the state below.
 *   State hook for the Home band (title/body switch): <html data-install-state="available|none"> is set on load and
 *   whenever it changes, and a "sj:install-state" event (detail: { state }) fires on document. "available" means an
 *   install action exists right now (Android prompt ready, or iOS not standalone and not dismissed); otherwise "none".
 *   All install elements should start with the hidden attribute; without JS nothing install-related shows.
 *   Aliases kept until the markup moves over (same behaviour): #install-button = [data-install-button],
 *   #ios-install-hint = [data-ios-hint], #ios-install-dismiss = [data-install-dismiss].
 *   Other elements:
 *   <div id="update-toast" role="status" hidden>
 *     New version ready. <button type="button" id="update-reload">Refresh</button>
 *   </div>
 * Offline save buttons: any <button data-save-offline="/files/name.pdf"> works. Optional status text goes in
 * an element with [data-save-offline-status] inside the same parent.
 */
(function () {
  "use strict";

  function $(id) { return document.getElementById(id); }
  function all(sel) { return document.querySelectorAll(sel); }
  function setHidden(list, hidden) { for (var i = 0; i < list.length; i++) list[i].hidden = hidden; }

  var BUTTONS = "[data-install-button], #install-button";
  var HOW = "[data-install-how]";
  var FALLBACK = "[data-install-fallback]";
  var HINTS = "[data-ios-hint], #ios-install-hint";
  var DISMISSERS = "[data-install-dismiss], #ios-install-dismiss";

  var standalone = false;
  try { standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true; } catch (e) {}

  var ua = navigator.userAgent || "";
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); // iPadOS reports as Mac
  var onHome = window.location.pathname === "/";

  // Dismissal lasts 14 days (flows 1.3). An old "1" value counts as expired.
  var DISMISS_KEY = "sj-ios-hint-dismissed";
  var DISMISS_MS = 14 * 24 * 60 * 60 * 1000;
  function isDismissed() {
    try {
      var at = parseInt(window.localStorage.getItem(DISMISS_KEY), 10);
      return at > 1000000000000 && Date.now() - at < DISMISS_MS;
    } catch (e) { return false; }
  }

  var deferred = null;   // the saved beforeinstallprompt event
  var installed = false; // appinstalled fired in this session
  var lastState = "";

  function online() { return navigator.onLine !== false; }

  function render() {
    var androidReady = !!deferred && !standalone && !installed && online();
    var iosReady = isIOS && !standalone && !installed && !isDismissed();
    var state = (androidReady || iosReady) ? "available" : "none";

    setHidden(all(BUTTONS), !androidReady);
    // Bare data-install-how: any non-installed state. data-install-how="ios": iOS route only.
    var hows = all(HOW);
    for (var i = 0; i < hows.length; i++) {
      var iosOnly = hows[i].getAttribute("data-install-how") === "ios";
      hows[i].hidden = standalone || installed || (iosOnly ? !iosReady : false);
    }
    setHidden(all(FALLBACK), state === "available");
    // In-flow iOS hint: never on "/" (the Home band replaces it), never when installed or dismissed.
    setHidden(all(HINTS), !(iosReady && !onHome));

    document.documentElement.setAttribute("data-install-state", state);
    if (state !== lastState) {
      lastState = state;
      document.dispatchEvent(new CustomEvent("sj:install-state", { detail: { state: state } }));
    }
  }

  // ---- Android / Chromium install button(s) ----
  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferred = event;
    render();
  });
  window.addEventListener("appinstalled", function () { deferred = null; installed = true; render(); });
  window.addEventListener("online", render);
  window.addEventListener("offline", render);

  document.addEventListener("click", function (event) {
    var t = event.target;
    if (!t || !t.closest) return;
    if (t.closest(BUTTONS)) {
      if (!deferred) return;
      var evt = deferred;
      deferred = null;
      render(); // hides every install button at once
      evt.prompt();
      return;
    }
    if (t.closest(DISMISSERS) || (t.closest("[data-dismiss]") && t.closest(HINTS))) {
      try { window.localStorage.setItem(DISMISS_KEY, String(Date.now())); } catch (e) {}
      render();
    }
  });

  render(); // iOS hint and the no-install fallback do not wait for any event

  // ---- Service worker, update toast, save for offline ----
  if (!("serviceWorker" in navigator)) return;

  var toast = $("update-toast");
  var reloadBtn = $("update-reload");
  var refreshing = false;

  function offerUpdate(worker) {
    if (!toast || !worker) return;
    show(toast);
    if (reloadBtn) {
      reloadBtn.onclick = function () { worker.postMessage({ type: "skipWaiting" }); };
    }
  }

  navigator.serviceWorker.addEventListener("controllerchange", function () {
    if (refreshing || !hadController) return; // first install claiming the page is not an update
    refreshing = true;
    window.location.reload();
  });
  var hadController = !!navigator.serviceWorker.controller;

  window.addEventListener("load", function () {
    navigator.serviceWorker.register("/sw.js", { scope: "/" }).then(function (reg) {
      if (reg.waiting && navigator.serviceWorker.controller) offerUpdate(reg.waiting);
      reg.addEventListener("updatefound", function () {
        var w = reg.installing;
        if (!w) return;
        w.addEventListener("statechange", function () {
          if (w.state === "installed" && navigator.serviceWorker.controller) offerUpdate(w);
        });
      });
      // Check for a new deploy when the app returns to the foreground.
      document.addEventListener("visibilitychange", function () { if (!document.hidden) reg.update().catch(function () {}); });
      if (navigator.storage && navigator.storage.persist) navigator.storage.persist().catch(function () {});
    }).catch(function () { /* site works without the worker */ });
  });

  // Save for offline: <button data-save-offline="/files/x.pdf">
  document.addEventListener("click", function (event) {
    var t = event.target;
    var btn = t && t.closest ? t.closest("[data-save-offline]") : null;
    if (!btn) return;
    navigator.serviceWorker.ready.then(function (reg) {
      if (reg.active) reg.active.postMessage({ type: "save-for-offline", url: btn.getAttribute("data-save-offline") });
    });
  });
  navigator.serviceWorker.addEventListener("message", function (event) {
    var d = event.data;
    if (!d || d.type !== "save-for-offline-result") return;
    var btns = document.querySelectorAll("[data-save-offline]");
    for (var i = 0; i < btns.length; i++) {
      if (btns[i].getAttribute("data-save-offline") !== d.url) continue;
      var status = btns[i].parentNode && btns[i].parentNode.querySelector("[data-save-offline-status]");
      if (status) status.textContent = d.ok ? "Saved for offline." : "Couldn't save. Check your connection and try again.";
    }
  });
})();
