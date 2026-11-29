/*
 * The Solo Journal: PWA enhancement (register service worker, install UI, update toast).
 * Load on every page:  <script src="/scripts/pwa.js" defer></script>   (external file: CSP script-src 'self')
 *
 * Every page (via the layout) must include:
 *   <head>
 *     <link rel="manifest" href="/manifest.webmanifest">
 *     <link rel="apple-touch-icon" href="/icons/apple-touch-icon-180.png">
 *     <meta name="theme-color" media="(prefers-color-scheme: light)" content="#f7f7f5">
 *     <meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0f1113">
 *     <meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
 *   </head>
 *   Elements (all optional; the script does nothing for ids that are missing):
 *   <button id="install-button" type="button" hidden>Install the app</button>
 *   <div id="ios-install-hint" hidden>
 *     <p>Install this app: tap Share, then Add to Home Screen.</p>
 *     <button type="button" id="ios-install-dismiss">Dismiss</button>   (optional; any [data-dismiss] button inside also works)
 *   </div>
 *   <div id="update-toast" role="status" hidden>
 *     New version ready. <button type="button" id="update-reload">Refresh</button>
 *   </div>
 * Offline save buttons: any <button data-save-offline="/files/name.pdf"> works. Optional status text goes in
 * an element with [data-save-offline-status] inside the same parent.
 */
(function () {
  "use strict";

  function $(id) { return document.getElementById(id); }
  function show(el) { if (el) el.hidden = false; }
  function hide(el) { if (el) el.hidden = true; }

  var standalone = false;
  try { standalone = window.matchMedia("(display-mode: standalone)").matches || window.navigator.standalone === true; } catch (e) {}

  // ---- Android / Chromium install button ----
  var deferred = null;
  var installButton = $("install-button");
  window.addEventListener("beforeinstallprompt", function (event) {
    event.preventDefault();
    deferred = event;
    if (!standalone) show(installButton);
  });
  if (installButton) {
    installButton.addEventListener("click", function () {
      if (!deferred) return;
      var evt = deferred;
      deferred = null;
      hide(installButton);
      evt.prompt();
    });
  }
  window.addEventListener("appinstalled", function () { deferred = null; hide(installButton); hide($("ios-install-hint")); });

  // ---- iOS hint (iPhone/iPad, not standalone, not dismissed) ----
  var DISMISS_KEY = "sj-ios-hint-dismissed";
  var hint = $("ios-install-hint");
  var ua = navigator.userAgent || "";
  var isIOS = /iPhone|iPad|iPod/.test(ua) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1); // iPadOS reports as Mac
  var dismissed = false;
  try { dismissed = window.localStorage.getItem(DISMISS_KEY) === "1"; } catch (e) {}
  if (hint && isIOS && !standalone && !dismissed) {
    show(hint);
    var dismissBtn = $("ios-install-dismiss") || hint.querySelector("[data-dismiss]");
    if (dismissBtn) {
      dismissBtn.addEventListener("click", function () {
        hide(hint);
        try { window.localStorage.setItem(DISMISS_KEY, "1"); } catch (e) {}
      });
    }
  }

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
