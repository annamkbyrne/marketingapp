// The Agent Console client (Quinn). Flows: docs/design/flows.md §2; copy: copy.md; API: docs/design/api.md.
// Security rules (Rook): every model, agent and diff string is rendered with textContent, never innerHTML;
// the Supabase access token goes only in the Authorization header; nothing from /api/* is stored anywhere;
// approve sends the proposal id only; ?code= is removed from the address bar after the OAuth return.
import { createClient } from "@supabase/supabase-js";
import { parseSse } from "./sse.js";
import { parseUnifiedDiff } from "./diff.js";
import { sizeText, t } from "./copy.js";

// ------------------------------------------------------------------ DOM helpers (text only)

const $ = (id) => /** @type {HTMLElement} */ (document.getElementById(id));

/** h("p", { class: "x", onclick }, "text", child) — strings become text nodes; there is no HTML path. */
function h(tag, attrs = {}, ...children) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(attrs)) {
    if (v === undefined || v === null || v === false) continue;
    if (k.startsWith("on") && typeof v === "function") el.addEventListener(k.slice(2), v);
    else if (k === "class") el.className = v;
    else el.setAttribute(k, v === true ? "" : String(v));
  }
  for (const c of children.flat()) if (c !== null && c !== undefined && c !== false) el.append(c instanceof Node ? c : document.createTextNode(String(c)));
  return el;
}

const liveStatus = $("live-status");
const liveAlert = $("live-alert");
/**
 * Set a live region, then clear it after ~5 s so old messages don't linger for screen-reader users (Iris N1).
 * Iris: messages that arrive while the 50 ms timer is pending are queued and spoken together (e.g. "Proposal ready."
 * followed at once by "… replied."), instead of the later one silently replacing the earlier one.
 */
function speak(region, text) {
  clearTimeout(region._clear);
  if (region._pending) {
    clearTimeout(region._pending);
    if (region._queue.at(-1) !== text) region._queue.push(text);
  } else {
    region._queue = [text];
    region.textContent = "";
  }
  region._pending = setTimeout(() => {
    region._pending = 0;
    region.textContent = region._queue.join(" ");
    region._queue = [];
    region._clear = setTimeout(() => { region.textContent = ""; }, 5000);
  }, 50);
}
function announce(text) { speak(liveStatus, text); }
function alertText(text) { speak(liveAlert, text); }

// aria-disabled instead of disabled for buttons that may hold focus, so focus is never dropped (Iris S2-S4).
function setAriaDisabled(el, off) {
  if (!el) return;
  if (off) el.setAttribute("aria-disabled", "true");
  else el.removeAttribute("aria-disabled");
}
const isAriaDisabled = (el) => el?.getAttribute("aria-disabled") === "true";

// ------------------------------------------------------------------ state

const state = {
  supabase: /** @type {import("@supabase/supabase-js").SupabaseClient | null} */ (null),
  email: "",
  agents: /** @type {any[]} */ ([]),
  agent: /** @type {any} */ (null),
  /** agentId -> { messages: {role, content}[], thread: HTMLOListElement, busy: boolean } */
  chats: new Map(),
  /** proposalId -> { agentId, summary, fileCount, status, card?: HTMLElement } */
  proposals: new Map(),
  review: /** @type {any} */ (null),
  view: "checking",
  returnTo: /** @type {null | { view: string, agentId?: string, proposalId?: string }} */ (null),
  abort: /** @type {AbortController | null} */ (null),
};

const VIEWS = ["checking", "signin", "notauth", "agents", "chat", "review", "result"];

function showView(name, { push = false, replace = false, focus = true } = {}) {
  closeSheets();
  for (const v of VIEWS) $(`view-${v}`).hidden = v !== name;
  state.view = name;
  const entry = { view: name, agentId: state.agent?.id, proposalId: state.review?.id };
  if (push) history.pushState(entry, "", location.pathname);
  else if (replace) history.replaceState(entry, "", location.pathname);
  if (focus) $(`view-${name}`).querySelector("h1")?.focus();
}

window.addEventListener("popstate", (e) => {
  const s = e.state;
  if (!s || !state.agents.length) return;
  if (s.view === "chat" && s.agentId) openChat(s.agentId, { fromHistory: true });
  else if (s.view === "review" && s.proposalId) openReview(s.proposalId, { fromHistory: true });
  else showView("agents");
});

function closeSheets() {
  for (const id of ["confirm-sheet", "session-sheet"]) {
    const d = /** @type {HTMLDialogElement} */ ($(id));
    if (d.open) d.close();
  }
}

// ------------------------------------------------------------------ offline

function setOffline(off) {
  const was = !$("console-offline").hidden;
  $("console-offline").hidden = !off;
  if (off && !was) announce(t("console.offline")); // Iris S7: one announcement, not a toggled live region
  $("signin-offline").hidden = !off;
  $("notauth-offline").hidden = !off;
  $("chat-offline").hidden = !off;
  $("confirm-offline").hidden = !off;
  for (const id of ["signin-submit", "signin-google"]) /** @type {HTMLButtonElement} */ ($(id)).disabled = off;
  updateComposer();
  updateReviewActions();
  const approveBtn = $("confirm-approve");
  if (!approveBtn.hasAttribute("aria-busy")) setAriaDisabled(approveBtn, off);
  // Wren: "Keep going" (and the other continue buttons) need a connection.
  for (const b of document.querySelectorAll("[data-needs-online]")) setAriaDisabled(b, off);
}
window.addEventListener("offline", () => setOffline(true));
window.addEventListener("online", () => {
  setOffline(false);
  announce(t("offline.backOnline"));
  if (state.view === "agents" && !state.agents.length) loadAgents();
});

// ------------------------------------------------------------------ API calls (Bearer only; 401 → refresh once)

class SessionExpired extends Error {}
class NotAuthorized extends Error {}

async function token() {
  const { data } = await state.supabase.auth.getSession();
  return data.session?.access_token ?? null;
}

/** fetch an /api/* path with the bearer token. Throws SessionExpired / NotAuthorized; returns other responses. */
async function api(path, init = {}, retried = false) {
  const tok = await token();
  if (!tok) throw new SessionExpired();
  const res = await fetch(path, {
    ...init,
    credentials: "same-origin",
    cache: "no-store",
    headers: { ...(init.headers ?? {}), authorization: `Bearer ${tok}` },
  });
  if (res.status === 401) {
    if (!retried) {
      const { data, error } = await state.supabase.auth.refreshSession();
      if (!error && data.session) return api(path, init, true);
    }
    throw new SessionExpired();
  }
  if (res.status === 403) {
    const body = await res.clone().json().catch(() => null);
    if (body?.error?.code === "forbidden") throw new NotAuthorized();
  }
  return res;
}

function handleAuthError(e) {
  if (e instanceof SessionExpired) { sessionExpired(); return true; }
  if (e instanceof NotAuthorized) { showNotAuthorized(); return true; }
  return false;
}

// ------------------------------------------------------------------ boot

async function boot() {
  $("checking-error").hidden = true;
  $("checking-text").hidden = false;
  setOffline(!navigator.onLine);
  const showCheckingError = (key = "console.checking.error") => {
    $("checking-error-text").textContent = t(key);
    $("checking-retry").hidden = key === "console.notConfigured";
    $("checking-error").hidden = false;
    $("checking-text").hidden = true;
    alertText(t(key)); // Iris S7
  };
  const timer = setTimeout(showCheckingError, 8000);
  try {
    if (!state.supabase) {
      const res = await fetch("/api/config", { cache: "no-store" });
      if (res.status === 503) { clearTimeout(timer); showCheckingError("console.notConfigured"); return; }
      if (!res.ok) throw new Error("config");
      const cfg = await res.json();
      state.supabase = createClient(cfg.supabaseUrl, cfg.supabaseAnonKey, {
        auth: { flowType: "pkce", persistSession: true, autoRefreshToken: true, detectSessionInUrl: true },
      });
    }
    // detectSessionInUrl exchanges ?code= during init; getSession waits for that.
    const { data } = await state.supabase.auth.getSession();
    const oauthError = new URLSearchParams(location.search).get("error") || new URLSearchParams(location.hash.slice(1)).get("error");
    cleanUrl();
    clearTimeout(timer);
    if (!data.session) {
      showSignIn(oauthError ? t("signin.error.google") : "");
      if (oauthError) { alertText(t("signin.error.google")); $("signin-google").focus(); }
      return;
    }
    state.email = data.session.user?.email ?? "";
    await loadAgents({ replace: true });
  } catch {
    clearTimeout(timer);
    showCheckingError();
  }
}

/** Remove OAuth leftovers (?code=, ?error=, #access_token) from the address bar (Rook T2). */
function cleanUrl() {
  if (location.search || location.hash) history.replaceState(history.state, "", location.pathname);
}

$("checking-retry").addEventListener("click", boot);

// ------------------------------------------------------------------ 2.1 sign in

function showSignIn(notice = "") {
  const n = $("signin-notice");
  n.textContent = notice;
  n.hidden = !notice;
  showView("signin", { replace: true });
  if (state.email) /** @type {HTMLInputElement} */ ($("signin-email")).value ||= state.email;
}

function fieldError(id, msg) {
  const el = $(`${id}-error`);
  el.textContent = msg;
  el.hidden = !msg;
  const input = $(id);
  if (input) msg ? input.setAttribute("aria-invalid", "true") : input.removeAttribute("aria-invalid");
}

$("signin-show").addEventListener("change", (e) => {
  /** @type {HTMLInputElement} */ ($("signin-password")).type = /** @type {HTMLInputElement} */ (e.target).checked ? "text" : "password";
});

$("signin-form").addEventListener("submit", async (e) => {
  e.preventDefault();
  const email = /** @type {HTMLInputElement} */ ($("signin-email")).value.trim();
  const password = /** @type {HTMLInputElement} */ ($("signin-password")).value;
  fieldError("signin-email", "");
  fieldError("signin-password", "");
  fieldError("signin", "");
  const emailBad = !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email);
  if (emailBad) fieldError("signin-email", t("signin.error.email"));
  if (!password) fieldError("signin-password", t("signin.error.password"));
  if (emailBad || !password) {
    alertText(emailBad ? t("signin.error.email") : t("signin.error.password"));
    $(emailBad ? "signin-email" : "signin-password").focus();
    return;
  }
  const btn = /** @type {HTMLButtonElement} */ ($("signin-submit"));
  btn.disabled = true;
  btn.setAttribute("aria-busy", "true");
  btn.textContent = t("signin.submitting");
  announce(t("signin.submitting"));
  try {
    const { data, error } = await state.supabase.auth.signInWithPassword({ email, password });
    if (error) {
      const msg = error.status === 429 ? t("signin.error.rateLimit")
        : error.name === "AuthRetryableFetchError" ? t("signin.error.network")
        : t("signin.error.credentials");
      fieldError("signin", msg);
      alertText(msg);
      $("signin-email").focus();
      return;
    }
    state.email = data.user?.email ?? email;
    announce(t("signin.success"));
    await afterSignIn();
  } catch {
    fieldError("signin", t("signin.error.network"));
    alertText(t("signin.error.network"));
  } finally {
    btn.disabled = !navigator.onLine;
    btn.removeAttribute("aria-busy");
    btn.textContent = t("signin.submit");
  }
});

$("signin-google").addEventListener("click", async () => {
  const btn = /** @type {HTMLButtonElement} */ ($("signin-google"));
  btn.disabled = true;
  announce(t("signin.redirecting"));
  btn.textContent = t("signin.redirecting");
  // redirectTo is built from our own origin, never from input (Rook T6). PKCE is set on the client.
  const { error } = await state.supabase.auth.signInWithOAuth({ provider: "google", options: { redirectTo: `${location.origin}/agents/` } });
  if (error) {
    btn.disabled = false;
    btn.textContent = t("signin.google");
    fieldError("signin", t("signin.error.google"));
    alertText(t("signin.error.google"));
    btn.focus();
  }
});

async function afterSignIn() {
  const back = state.returnTo;
  state.returnTo = null;
  if (back && state.agents.length) {
    if (back.view === "review" && back.proposalId) return openReview(back.proposalId, { fromHistory: true });
    if (back.view === "chat" && back.agentId) return openChat(back.agentId, { fromHistory: true });
  }
  await loadAgents({ replace: true });
}

// ------------------------------------------------------------------ sign out, not authorized, session expired

async function signOut() {
  state.abort?.abort();
  state.chats.clear();
  state.proposals.clear();
  state.agents = [];
  state.returnTo = null;
  try { await state.supabase.auth.signOut({ scope: navigator.onLine ? "global" : "local" }); } catch { /* local session is cleared anyway */ }
  try { await state.supabase.auth.signOut({ scope: "local" }); } catch { /* already gone */ }
  /** @type {HTMLInputElement} */ ($("signin-password")).value = "";
  showSignIn();
  announce(t("signout.done"));
}
$("agents-signout").addEventListener("click", signOut);
$("notauth-signout").addEventListener("click", signOut);

function showNotAuthorized() {
  state.abort?.abort();
  state.agents = [];
  $("notauth-body").textContent = t("notauth.body", { email: state.email || t("notauth.someone") });
  showView("notauth", { replace: true });
  alertText(t("notauth.title"));
}

function sessionExpired() {
  if (state.view !== "signin") state.returnTo = { view: state.view, agentId: state.agent?.id, proposalId: state.review?.id };
  closeSheets();
  // Wren: mention the saved proposal only when one is on screen (review view, or a proposal card in this chat).
  const chat = state.agent ? state.chats.get(state.agent.id) : null;
  const hasProposal = state.view === "review" || (state.view === "chat" && !!chat?.thread.querySelector(".console-proposal"));
  $("session-body").textContent = t(hasProposal ? "session.expired.body.proposal" : "session.expired.body");
  const d = /** @type {HTMLDialogElement} */ ($("session-sheet"));
  d.showModal();
  $("session-title").focus();
  alertText(t("session.expired.title"));
}
// Iris S5: Escape must not dismiss the session dialog into a dead console; the only way on is Sign in.
$("session-sheet").addEventListener("cancel", (e) => e.preventDefault());
$("session-signin").addEventListener("click", () => {
  /** @type {HTMLDialogElement} */ ($("session-sheet")).close();
  showSignIn();
});

// ------------------------------------------------------------------ 2.3 agent list

async function loadAgents({ replace = false } = {}) {
  const list = $("agents-list");
  const st = $("agents-state");
  st.replaceChildren(h("p", { class: "muted" }, t("agents.loading")));
  list.setAttribute("aria-busy", "true");
  try {
    const res = await api("/api/agents");
    if (!res.ok) throw new Error(String(res.status));
    state.agents = await res.json();
    renderAgents();
    $("agents-email").textContent = state.email ? t("agents.signedInAs", { email: state.email }) : "";
    showView("agents", { replace: replace || state.view === "checking" || state.view === "signin", push: !replace && state.view !== "checking" && state.view !== "signin" && state.view !== "agents" });
  } catch (e) {
    if (handleAuthError(e)) return;
    showView("agents", { replace: true });
    const retry = h("button", { type: "button", class: "btn btn--secondary", onclick: () => loadAgents({ replace: true }) }, t("common.tryAgain"));
    const msg = navigator.onLine ? t("agents.error") : t("agents.offline");
    st.replaceChildren(h("div", { class: "console-error" }, h("p", {}, msg), retry));
    alertText(msg); // Iris S7
  } finally {
    list.removeAttribute("aria-busy");
  }
}

const modelWord = (id) => (/opus/.test(id) ? "opus" : /sonnet/.test(id) ? "sonnet" : /haiku/.test(id) ? "haiku" : "");

function renderAgents() {
  const list = $("agents-list");
  const st = $("agents-state");
  list.replaceChildren();
  if (!state.agents.length) {
    st.replaceChildren(h("p", {}, t("agents.empty"), " ", h("a", { href: "/guide/" }, t("agents.guideLink"))));
    return;
  }
  st.replaceChildren();
  for (const a of state.agents) {
    const name = a.firstName || a.id;
    const word = modelWord(a.modelId);
    const titleId = `agent-${a.id}-name`;
    const pers = h("p", { class: "agent-card__personality console-clamp", id: `agent-${a.id}-pers` }, a.personality || "");
    const persToggle = (a.personality || "").length > 140
      ? h("button", { type: "button", class: "console-linkbtn", "aria-expanded": "false", "aria-controls": pers.id, onclick: (ev) => {
          const b = /** @type {HTMLButtonElement} */ (ev.currentTarget);
          const open = b.getAttribute("aria-expanded") !== "true";
          b.setAttribute("aria-expanded", String(open));
          pers.classList.toggle("console-clamp", !open);
          b.textContent = open ? t("agents.personality.less") : t("agents.personality.more");
        } }, t("agents.personality.more"))
      : null;
    if (!persToggle) pers.classList.remove("console-clamp");
    const docs = (a.knowledge || []).filter((p) => p.includes("/docs/"));
    const examples = (a.knowledge || []).filter((p) => p.includes("/examples/"));
    const knowId = `agent-${a.id}-know`;
    const fileName = (p) => p.split("/").slice(3).join("/");
    const knowPanel = h("div", { id: knowId, class: "console-knowledge", hidden: true },
      docs.length ? [h("h3", {}, t("agents.knowledge.docs")), h("ul", {}, docs.map((p) => h("li", {}, fileName(p))))] : null,
      examples.length ? [h("h3", {}, t("agents.knowledge.examples")), h("ul", {}, examples.map((p) => h("li", {}, fileName(p))))] : null,
    );
    const n = (a.knowledge || []).length;
    const knowBtn = h("button", { type: "button", class: "console-linkbtn", "aria-expanded": "false", "aria-controls": knowId, onclick: (ev) => {
      const b = /** @type {HTMLButtonElement} */ (ev.currentTarget);
      const open = b.getAttribute("aria-expanded") !== "true";
      b.setAttribute("aria-expanded", String(open));
      knowPanel.hidden = !open;
    } }, t("agents.knowledge", { n }));
    list.append(h("li", {},
      h("article", { class: "card console-agent", "aria-labelledby": titleId },
        h("h2", { id: titleId, class: "console-agent__name" }, name),
        h("p", { class: "console-agent__meta" },
          h("span", { class: "console-agent__id" }, h("span", { class: "muted" }, `${t("agents.id")} `), h("code", {}, a.id)),
          " ",
          h("span", { class: `badge${word ? ` badge--${word}` : ""}` }, t("agents.model", { model: a.model || word }))),
        pers, persToggle,
        n ? knowBtn : null, n ? knowPanel : null,
        h("button", { type: "button", class: "btn btn--primary btn--block console-agent__chat", onclick: () => openChat(a.id) }, t("agents.chat", { firstName: name })),
      )));
  }
}

// ------------------------------------------------------------------ 2.4 chat

const nameOf = (agent) => agent?.firstName || agent?.id || t("chat.agentFallback");

function chatFor(agentId) {
  let c = state.chats.get(agentId);
  if (!c) {
    c = { messages: [], thread: /** @type {HTMLOListElement} */ (h("ol", { class: "chat console-thread", "aria-label": t("chat.conversation") })), busy: false, lastUser: "" };
    state.chats.set(agentId, c);
  }
  return c;
}

function openChat(agentId, { fromHistory = false, scroll = true } = {}) {
  const agent = state.agents.find((a) => a.id === agentId);
  if (!agent) return showView("agents");
  state.agent = agent;
  const name = nameOf(agent);
  const c = chatFor(agentId);
  $("chat-title").textContent = t("chat.title", { firstName: name });
  $("chat-model").textContent = t("agents.model", { model: agent.model || modelWord(agent.modelId) });
  $("chat-input-label").textContent = t("chat.composer.label", { firstName: name });
  $("chat-thread-host").replaceChildren(c.thread);
  if (!c.thread.children.length) renderChatEmpty(c, agent);
  showView("chat", { push: !fromHistory, replace: fromHistory });
  updateComposer();
  // Iris: Back to chat focuses the chat title; a forced scroll would push it off-screen, so only offer "Jump to latest".
  scrollToEnd(scroll);
}

function renderChatEmpty(c, agent) {
  const name = nameOf(agent);
  const suggestions = ["chat.suggest1", "chat.suggest2", "chat.suggest3"].map((k) =>
    h("li", {}, h("button", { type: "button", class: "btn btn--secondary", onclick: () => { setDraft(t(k)); $("chat-input").focus(); } }, t(k))));
  c.thread.append(h("li", { class: "console-empty", "data-empty": "" }, h("p", {}, t("chat.empty", { firstName: name })), h("ul", { class: "cluster console-suggest" }, suggestions)));
}

function setDraft(text) {
  /** @type {HTMLTextAreaElement} */ ($("chat-input")).value = text;
  updateComposer();
}

function updateComposer() {
  const c = state.agent ? state.chats.get(state.agent.id) : null;
  const busy = !!c?.busy;
  const input = /** @type {HTMLTextAreaElement} */ ($("chat-input"));
  const send = /** @type {HTMLButtonElement} */ ($("chat-send"));
  input.disabled = !navigator.onLine;
  $("chat-stop").hidden = !busy;
  // Iris S2: Send stays in place and is aria-disabled while busy, so focus is never dropped from it.
  setAriaDisabled(send, busy || !navigator.onLine || !input.value.trim() || (c?.cooldownUntil ?? 0) > Date.now());
}

/** Iris S2: after a button that had focus goes away, focus Stop while a reply streams, else the message box. */
function focusComposer() {
  const c = state.agent ? state.chats.get(state.agent.id) : null;
  (c?.busy ? $("chat-stop") : $("chat-input")).focus();
}

$("chat-input").addEventListener("input", updateComposer);
$("chat-input").addEventListener("keydown", (e) => {
  if (e.key === "Enter" && (e.metaKey || e.ctrlKey)) { e.preventDefault(); $("chat-form").requestSubmit(); }
});
$("chat-form").addEventListener("submit", (e) => {
  e.preventDefault();
  const input = /** @type {HTMLTextAreaElement} */ ($("chat-input"));
  const text = input.value.trim();
  if (!text || !state.agent || isAriaDisabled($("chat-send"))) return;
  input.value = "";
  sendMessage(text);
});
$("chat-stop").addEventListener("click", () => state.abort?.abort());
$("chat-back").addEventListener("click", () => history.length > 1 && history.state?.view === "chat" ? history.back() : showView("agents", { push: true }));

function isNearBottom() {
  return window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 120;
}
function scrollToEnd(force = false) {
  if (force || isNearBottom()) { window.scrollTo({ top: document.documentElement.scrollHeight }); $("chat-jump").hidden = true; }
  else $("chat-jump").hidden = false;
}
$("chat-jump").addEventListener("click", () => { scrollToEnd(true); $("chat-input").focus(); });
window.addEventListener("scroll", () => { if (isNearBottom()) $("chat-jump").hidden = true; }, { passive: true });

function bubble(who, kind, text = "") {
  const textEl = h("span", { class: "bubble__text" }, text);
  const li = h("li", { class: `bubble bubble--${kind}` }, h("span", { class: "bubble__who" }, who), textEl);
  return { li, textEl };
}

function sendMessage(text, { visible = true } = {}) {
  const agent = state.agent;
  const c = chatFor(agent.id);
  c.thread.querySelector("[data-empty]")?.remove();
  if (visible) c.thread.append(bubble(t("chat.you"), "user", text).li);
  c.messages.push({ role: "user", content: text });
  c.lastUser = text;
  streamReply(agent, c);
}

/** Stream one reply. The server is the authority for everything; we only render its events as text. */
async function streamReply(agent, c) {
  const name = nameOf(agent);
  const { li, textEl } = bubble(name, "agent");
  li.setAttribute("aria-busy", "true");
  const typing = h("span", { class: "console-typing" }, h("span", { class: "typing", "aria-hidden": "true" }, h("span"), h("span"), h("span")), " ", t("chat.replying", { firstName: name }));
  li.append(typing);
  c.thread.append(li);
  scrollToEnd();
  c.busy = true;
  updateComposer();
  announce(t("chat.replying", { firstName: name }));
  const ac = new AbortController();
  state.abort = ac;
  let reply = "";
  let ended = false;
  let handoff = null;
  let errorCode = null;
  const finish = () => {
    const stopHadFocus = document.activeElement === $("chat-stop");
    li.removeAttribute("aria-busy"); typing.remove(); c.busy = false; state.abort = null; updateComposer();
    if (stopHadFocus) $("chat-input").focus(); // Iris S2: Stop is about to hide
  };
  try {
    const res = await api("/api/agent-chat", {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ agentId: agent.id, messages: c.messages }),
      signal: ac.signal,
    });
    if (!res.ok || !res.body) {
      const body = await res.json().catch(() => null);
      const code = body?.error?.code;
      finish();
      li.remove();
      if (res.status === 429 && code === "budget_exceeded") return inlineError(c, t("chat.error.budget"));
      if (res.status === 429 && code === "busy") return inlineError(c, t("chat.error.busy"), retryButton(c));
      if (res.status === 429) return rateLimited(c);
      return inlineError(c, t("chat.error.generic"), retryButton(c));
    }
    for await (const ev of parseSse(res.body)) {
      if (ev.event === "text" && typeof ev.data === "string") {
        reply += ev.data;
        textEl.textContent = reply;
        scrollToEnd();
      } else if (ev.event === "proposal" && ev.data && typeof ev.data.id === "string") {
        addProposalCard(c, agent, ev.data);
      } else if (ev.event === "handoff" && ev.data && Array.isArray(ev.data.messages)) {
        handoff = ev.data;
      } else if (ev.event === "error" && ev.data) {
        errorCode = String(ev.data.code || "upstream_error");
      } else if (ev.event === "done") {
        ended = true;
      }
    }
    finish();
    if (!ended) throw new Error("stream ended early");
  } catch (e) {
    finish();
    if (handleAuthError(e)) { li.remove(); return; }
    if (ac.signal.aborted) {
      if (reply) c.messages.push({ role: "assistant", content: reply });
      li.append(h("span", { class: "console-tag" }, t("chat.stopped")));
      announce(t("chat.stopped"));
      $("chat-input").focus();
      return;
    }
    if (!reply) li.remove();
    else c.messages.push({ role: "assistant", content: reply });
    // Wren: say "offline" when that's why the stream broke.
    return inlineError(c, navigator.onLine ? t("chat.error.generic") : t("chat.error.offline"), retryButton(c));
  }
  if (!reply && !handoff && !errorCode) textEl.textContent = "…";
  if (handoff) {
    c.messages = handoff.messages.filter((m) => m && (m.role === "user" || m.role === "assistant") && typeof m.content === "string");
    return showHandoff(c, agent);
  }
  if (reply) c.messages.push({ role: "assistant", content: reply });
  if (errorCode === "refusal") return inlineError(c, t("chat.error.declined", { firstName: name }));
  if (errorCode === "max_tokens") return inlineError(c, t("chat.error.cutoff"), continueButton("btn btn--secondary", t("chat.continue"), () => sendMessage(t("chat.continue.prompt"))));
  if (errorCode === "budget_exceeded") return inlineError(c, t("chat.error.budget"));
  if (errorCode) return inlineError(c, t("chat.error.generic"), retryButton(c));
  announce(t("chat.replied", { firstName: name }));
}

function inlineError(c, message, action = null) {
  // Iris S1: role="group" goes on a div inside the li, never on the li itself.
  c.thread.append(h("li", { class: "console-inline-error" }, h("div", { role: "group", "aria-label": t("common.error") }, h("p", {}, message), action)));
  alertText(message);
  scrollToEnd();
}

/**
 * A button that removes its own block and starts a new reply. It needs a connection (aria-disabled offline, Wren)
 * and moves focus to Stop once the block is gone (Iris S2).
 */
function continueButton(cls, label, run) {
  return h("button", { type: "button", class: cls, "data-needs-online": "", "aria-disabled": navigator.onLine ? null : "true", onclick: (ev) => {
    const b = /** @type {HTMLElement} */ (ev.currentTarget);
    if (isAriaDisabled(b)) return;
    b.closest(".console-thread > li")?.remove();
    run();
    focusComposer();
  } }, label);
}

/** "Try again" resends the conversation as it stands (the last user message is already in it). */
function retryButton(c) {
  return continueButton("btn btn--secondary", t("common.tryAgain"), () => {
    if (c.messages.at(-1)?.role !== "user") c.messages.push({ role: "user", content: c.lastUser || t("chat.continue.prompt") });
    streamReply(state.agent, c);
  });
}

function rateLimited(c) {
  c.cooldownUntil = Date.now() + 60_000;
  const note = h("p", { class: "field__hint" }, t("chat.retryIn", { n: 60 }));
  const btn = /** @type {HTMLButtonElement} */ (retryButton(c));
  btn.disabled = true; // never focused yet, so disabled is fine here
  inlineError(c, t("chat.error.rateLimit"), [note, btn]);
  updateComposer();
  const tick = setInterval(() => {
    const left = Math.ceil(((c.cooldownUntil ?? 0) - Date.now()) / 1000);
    if (left <= 0) { clearInterval(tick); note.textContent = ""; btn.disabled = false; updateComposer(); return; }
    note.textContent = t("chat.retryIn", { n: left }); // updated every 10 s, not announced
  }, 10_000);
}

function showHandoff(c, agent) {
  const name = nameOf(agent);
  const titleId = `handoff-${Date.now()}`;
  const block = h("li", { class: "console-handoff" },
    h("section", { "aria-labelledby": titleId },
      h("h2", { id: titleId, class: "console-h3" }, t("chat.handoff.title")),
      h("p", {}, t("chat.handoff.body", { firstName: name })),
      continueButton("btn btn--primary", t("chat.handoff.continue"), () => {
        c.messages.push({ role: "user", content: t("chat.handoff.prompt") });
        c.lastUser = t("chat.handoff.prompt");
        streamReply(agent, c);
      })));
  c.thread.append(block);
  announce(t("chat.handoff.announce", { firstName: name }));
  scrollToEnd();
}

// ------------------------------------------------------------------ 2.5 proposal card

const statusText = (status) => ({
  committed: t("proposal.card.published"),
  rejected: t("proposal.card.rejected"),
  conflict: t("proposal.card.conflict"),
  committing: t("proposal.card.committing"),
}[status] ?? "");

function addProposalCard(c, agent, data) {
  const id = data.id;
  const n = Number(data.fileCount) || 0;
  const titleId = `card-${id}`;
  const status = h("p", { class: "console-card-status" });
  const reviewBtn = h("button", { type: "button", class: "btn btn--primary", onclick: () => openReview(id) }, t("proposal.card.review"));
  const card = h("li", { class: "console-proposal-item" },
    h("article", { class: "card console-proposal", "aria-labelledby": titleId },
      h("h2", { id: titleId, class: "console-h3", tabindex: "-1" }, t("proposal.card.title", { firstName: nameOf(agent), n })),
      h("p", {}, String(data.summary ?? "")),
      status,
      reviewBtn));
  c.thread.append(card);
  state.proposals.set(id, { agentId: agent.id, summary: String(data.summary ?? ""), fileCount: n, status: "pending", card, statusEl: status, titleId });
  announce(t("proposal.ready"));
  scrollToEnd();
}

function setProposalStatus(id, status, commitUrl = null) {
  const p = state.proposals.get(id);
  if (!p) return;
  if (p.status === status) return;
  p.status = status;
  p.statusEl.replaceChildren(statusText(status));
  if (status === "committed") {
    p.statusEl.prepend(h("span", { "aria-hidden": "true" }, "✓ "));
    if (commitUrl) p.statusEl.append(" ", extLink(commitUrl, t("proposal.viewCommit")));
  }
  // No announcement here (Iris S6): the review banner or result view already says it once.
}

function extLink(href, text) {
  const safe = /^https:\/\//.test(href) ? href : "#";
  return h("a", { href: safe, target: "_blank", rel: "noopener noreferrer" }, text, h("span", { class: "sr-only" }, t("common.opensNewTab")));
}

// ------------------------------------------------------------------ 2.6 review

async function openReview(id, { fromHistory = false } = {}) {
  const body = $("review-body");
  state.review = { id, data: null };
  body.setAttribute("aria-busy", "true");
  body.replaceChildren(h("h1", { id: "review-title", tabindex: "-1" }, t("review.loading")), h("div", { class: "console-skeletons", "aria-hidden": "true" }, h("div"), h("div")));
  showView("review", { push: !fromHistory, replace: fromHistory });
  announce(t("review.loading"));
  try {
    const res = await api(`/api/proposals/${encodeURIComponent(id)}`);
    if (!res.ok) throw new Error(String(res.status));
    const data = await res.json();
    state.review = { id, data };
    if (!state.agent || state.agent.id !== data.agentId) state.agent = state.agents.find((a) => a.id === data.agentId) ?? state.agent;
    renderReview(data);
    if (data.status !== "pending") setProposalStatus(id, data.status, data.commitUrl);
  } catch (e) {
    if (handleAuthError(e)) return;
    body.replaceChildren(
      h("h1", { id: "review-title", tabindex: "-1" }, navigator.onLine ? t("review.error") : t("review.error.offline")),
      h("button", { type: "button", class: "btn btn--secondary", onclick: () => openReview(id, { fromHistory: true }) }, t("common.tryAgain")));
    $("review-title").focus();
  } finally {
    body.removeAttribute("aria-busy");
  }
}

$("review-back").addEventListener("click", backToChat);
function backToChat() {
  const agentId = state.review?.data?.agentId ?? state.agent?.id;
  if (agentId) openChat(agentId, { fromHistory: true, scroll: false });
  else showView("agents", { replace: true });
}

const FILE_WORD = { create: "review.file.create", update: "review.file.update", delete: "review.file.delete" };
const COLLAPSE_OVER = 400;

function renderReview(data) {
  const body = $("review-body");
  const n = data.files.length;
  const name = nameOf(state.agents.find((a) => a.id === data.agentId));
  const when = new Date(data.createdAt);
  const time = Number.isNaN(when.getTime()) ? "" : when.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
  const parts = [
    h("h1", { id: "review-title", tabindex: "-1" }, t("review.title", { n })),
    h("p", { class: "muted" }, t("review.from", { firstName: name, time })),
    h("p", { class: "console-summary" }, String(data.summary ?? "")),
    h("div", { id: "review-banner" }),
  ];
  if (!n) {
    parts.push(h("p", {}, t("review.empty")));
    body.replaceChildren(...parts);
    return;
  }
  if (data.status === "pending") parts.splice(3, 0, h("p", {}, h("a", { href: "#review-actions", class: "console-skip" }, t("review.skipToActions"))));
  // Wren: the stale notice carries its own redo button (with its own prompt), and only while Approve is possible.
  if (data.status === "pending" && data.files.some((f) => f.stale))
    parts.push(h("div", { class: "console-notice stack" }, h("p", {}, t("review.stale", { firstName: name })),
      redoButton("btn btn--secondary", t("review.conflict.redo", { firstName: name }), t("review.stale.prompt"))));

  parts.push(h("ul", { class: "console-filelist", "aria-label": t("review.files", { n }) },
    data.files.map((f, i) => h("li", {},
      h("a", { href: `#diff-${i}` }, h("code", {}, f.path)), " ",
      h("span", { class: "console-tag" }, t(FILE_WORD[f.action] ?? "review.file.update")), " ",
      f.warnings?.length ? [h("span", { class: "console-tag console-tag--warn" }, t("review.file.warning")), " "] : null,
      h("span", { class: "muted" }, t("review.file.counts", { a: f.added ?? 0, r: f.removed ?? 0 }))))));

  data.files.forEach((f, i) => parts.push(renderFileDiff(f, i)));

  if (data.status === "pending") {
    const reject = h("button", { type: "button", class: "btn btn--secondary console-danger-outline", id: "review-reject", onclick: rejectProposal }, t("review.reject"));
    const approve = h("button", { type: "button", class: "btn btn--primary", id: "review-approve", onclick: openConfirm }, t("review.approve"));
    parts.push(h("div", { class: "console-actions", id: "review-actions", tabindex: "-1" },
      h("p", { class: "field__hint", id: "review-offline", hidden: navigator.onLine }, t("review.offline")),
      h("p", { class: "field__error", id: "review-reject-error", hidden: true }),
      h("div", { class: "console-actions__row" }, reject, approve)));
  }
  body.replaceChildren(...parts);
  watchActionsHeight();
  updateReviewActions();
  if (data.status !== "pending") showReviewBanner(data.status, { ...data, reason: data.conflictReason });
  else $("review-title").focus();
}

/**
 * Iris finding 1 (WCAG 2.4.11): the sticky Send back / Approve bar must never cover the focused element. Its real
 * height (it grows at 200% text) goes into --console-actions-h, which console.css adds to scroll-padding-bottom.
 * CSSOM setProperty is allowed by our CSP (no inline style attribute is written).
 */
let actionsObserver = /** @type {ResizeObserver | null} */ (null);
function watchActionsHeight() {
  actionsObserver?.disconnect();
  const bar = document.getElementById("review-actions");
  const root = document.documentElement;
  if (!bar || typeof ResizeObserver === "undefined") return;
  const set = () => root.style.setProperty("--console-actions-h", `${Math.ceil(bar.getBoundingClientRect().height)}px`);
  actionsObserver = new ResizeObserver(set);
  actionsObserver.observe(bar);
  set();
}

function renderFileDiff(f, i) {
  const section = h("section", { class: "diff console-diff", id: `diff-${i}`, "aria-labelledby": `diff-${i}-title` });
  const header = h("div", { class: "diff__file" },
    h("h2", { class: "diff__path", id: `diff-${i}-title` }, f.path),
    h("span", { class: "diff__counts" }, `${t(FILE_WORD[f.action] ?? "review.file.update")}. ${t("review.file.counts", { a: f.added ?? 0, r: f.removed ?? 0 })}. ${sizeText(f.bytes)}`));
  section.append(header);
  if (f.warnings?.length) section.append(h("p", { class: "console-notice console-notice--warn" }, h("span", { "aria-hidden": "true" }, "⚠ "), t("review.warnings", { list: f.warnings.join(", ") })));
  if (f.stale) section.append(h("p", { class: "console-notice" }, t("review.file.stale")));
  if (typeof f.diff !== "string") return section;
  const parsed = parseUnifiedDiff(f.diff);
  const rows = h("div", { class: "diff__body" });
  for (const hunk of parsed.hunks) {
    if (hunk.gapBefore > 0) rows.append(h("div", { class: "diff__row console-gap" }, h("span", { class: "diff__num", "aria-hidden": "true" }), h("span", { class: "diff__sign", "aria-hidden": "true" }), h("span", { class: "diff__code" }, t("review.diff.gap", { n: hunk.gapBefore }))));
    hunk.rows.forEach((r, j) => {
      const sign = r.kind === "add" ? "+" : r.kind === "del" ? "−" : " ";
      // Iris S9: context lines get the hidden "Unchanged: " prefix too.
      const hidden = r.kind === "add" ? t("review.diff.added") : r.kind === "del" ? t("review.diff.removed") : t("review.diff.unchanged");
      const num = r.kind === "del" ? r.oldNo : r.newNo;
      rows.append(h("div", { class: `diff__row diff__row--${r.kind === "add" ? "add" : r.kind === "del" ? "del" : "ctx"}` },
        h("span", { class: "diff__num", "aria-hidden": j === 0 ? null : "true" }, j === 0 ? h("span", { class: "sr-only" }, t("review.diff.line")) : null, String(num ?? "")),
        h("span", { class: "diff__sign", "aria-hidden": "true" }, sign),
        // Iris: an empty line reads "Unchanged: blank line" (one hidden span, so it is one phrase).
        h("code", { class: "diff__code" }, h("span", { class: "sr-only" }, r.text === "" ? `${hidden}${t("review.diff.blank")}` : hidden), r.text)));
    });
  }
  // Iris S9: no tabindex: lines wrap (console.css), so the region never scrolls and needs no keyboard stop.
  const scroll = h("div", { class: "diff__scroll", role: "region", "aria-label": t("review.diff.region", { path: f.path }) }, rows);
  const changed = parsed.added + parsed.removed;
  if (changed > COLLAPSE_OVER) {
    scroll.hidden = true;
    const btn = h("button", { type: "button", class: "btn btn--secondary", "aria-expanded": "false", onclick: (ev) => {
      const b = /** @type {HTMLButtonElement} */ (ev.currentTarget);
      const open = b.getAttribute("aria-expanded") !== "true";
      b.setAttribute("aria-expanded", String(open));
      scroll.hidden = !open;
    } }, t("review.expand", { n: changed }));
    section.append(btn);
  }
  section.append(scroll);
  return section;
}

function updateReviewActions() {
  const off = !navigator.onLine;
  const busy = !!document.querySelector("#review-actions [aria-busy]");
  for (const id of ["review-reject", "review-approve"]) setAriaDisabled(document.getElementById(id), off || busy);
  const o = document.getElementById("review-offline");
  if (o) o.hidden = !off;
}

/** Edge states replace the bottom bar (flows.md §2.6, §2.13). */
function showReviewBanner(kind, extra = {}) {
  const name = nameOf(state.agent);
  document.getElementById("review-actions")?.remove();
  document.querySelector(".console-skip")?.remove();
  const banner = $("review-banner");
  const discard = h("button", { type: "button", class: "btn btn--secondary", onclick: discardProposal }, t("review.discard"));
  const back = h("button", { type: "button", class: "btn btn--secondary", onclick: backToChat }, t("review.back"));
  let content;
  let message;
  if (kind === "conflict") {
    // Kai: not-applicable = GitHub refused the tree/commit itself; the other two reasons are "the site changed".
    message = extra.reason === "not-applicable" ? t("review.conflict.notApplicable") : t("review.conflict", { firstName: name });
    content = [h("p", {}, message), h("div", { class: "cluster" },
      redoButton("btn btn--primary", t("review.conflict.redo", { firstName: name }), t("review.conflict.prompt")), discard)];
  } else if (kind === "not_allowed") {
    message = t("review.rejectedPath");
    content = [h("p", {}, message), h("ul", {}, (extra.paths ?? []).map((p) => h("li", {}, h("code", {}, String(p))))), discard];
  } else if (kind === "committed") {
    message = t("review.alreadyApproved");
    content = [h("p", {}, message), h("div", { class: "cluster" }, extra.commitUrl ? extLink(extra.commitUrl, t("proposal.viewCommit")) : null, back)];
  } else if (kind === "committing") {
    message = t("review.committing");
    content = [h("p", {}, message), back];
  } else {
    message = t("review.alreadyRejected");
    content = [h("p", {}, message), back];
  }
  // Iris S6: no role="alert" on the block; the message is said exactly once, here.
  banner.replaceChildren(h("div", { class: "console-banner-block" }, content));
  alertText(message);
  banner.querySelector("button, a")?.focus();
}

async function rejectProposal() {
  const id = state.review?.id;
  const reject = /** @type {HTMLButtonElement} */ ($("review-reject"));
  const approve = /** @type {HTMLButtonElement} */ ($("review-approve"));
  if (isAriaDisabled(reject)) return;
  reject.setAttribute("aria-busy", "true");
  updateReviewActions();
  reject.textContent = t("review.rejecting");
  try {
    const res = await api(`/api/proposals/${encodeURIComponent(id)}/reject`, { method: "POST" });
    const body = await res.json().catch(() => ({}));
    if (res.ok) return afterRejected(id);
    if (res.status === 409) { reject.removeAttribute("aria-busy"); setProposalStatus(id, body.status, body.commitUrl); return showReviewBanner(body.status, body); }
    throw new Error(String(res.status));
  } catch (e) {
    if (handleAuthError(e)) return;
    const err = $("review-reject-error");
    err.textContent = t("review.reject.error");
    err.hidden = false;
    alertText(t("review.reject.error"));
  } finally {
    reject.removeAttribute("aria-busy");
    if (document.body.contains(reject)) { reject.textContent = t("review.reject"); updateReviewActions(); }
  }
}

function afterRejected(id) {
  setProposalStatus(id, "rejected");
  backToChat();
  const p = state.proposals.get(id);
  announce(t("review.rejected", { firstName: nameOf(state.agent) }));
  if (p) document.getElementById(p.titleId)?.focus();
}

async function discardProposal() {
  const id = state.review?.id;
  try {
    const res = await api(`/api/proposals/${encodeURIComponent(id)}/reject`, { method: "POST" });
    if (res.ok) return afterRejected(id);
  } catch (e) {
    if (handleAuthError(e)) return;
  }
  backToChat(); // already decided (conflict is final): nothing left to discard
}

/** Wren: both redo buttons need a connection (aria-disabled offline, kept focusable) and send their own prompt. */
function redoButton(cls, label, prompt) {
  return h("button", { type: "button", class: cls, "data-needs-online": "", "aria-disabled": navigator.onLine ? null : "true", onclick: (ev) => {
    if (isAriaDisabled(/** @type {HTMLElement} */ (ev.currentTarget))) return;
    redoProposal(prompt);
  } }, label);
}

function redoProposal(prompt) {
  const agentId = state.review?.data?.agentId ?? state.agent?.id;
  backToChat();
  if (agentId && state.agent) {
    sendMessage(prompt);
    scrollToEnd(true); // the owner asked for this reply, so show it
    focusComposer(); // Stop while it streams (Iris S2)
  }
}

// ------------------------------------------------------------------ 2.8 confirm sheet → 2.9 result

function openConfirm() {
  const data = state.review?.data;
  if (!data) return;
  const n = data.files.length;
  closeSheets();
  $("confirm-body").textContent = t("confirm.body", { n });
  const warned = data.files.filter((f) => f.warnings?.length).length;
  $("confirm-warnings").textContent = warned ? t("confirm.warnings", { n: warned }) : "";
  $("confirm-warnings").hidden = !warned;
  $("confirm-paths").replaceChildren(...data.files.map((f) => h("li", {}, h("code", {}, f.path), " ",
    h("span", { class: "console-tag" }, t(FILE_WORD[f.action] ?? "review.file.update")),
    f.warnings?.length ? [" ", h("span", { class: "console-tag console-tag--warn" }, t("review.file.warning"))] : null)));
  const btn = /** @type {HTMLButtonElement} */ ($("confirm-approve"));
  btn.textContent = t("confirm.approve", { n });
  btn.removeAttribute("aria-busy");
  setAriaDisabled(btn, !navigator.onLine);
  setAriaDisabled($("confirm-cancel"), false);
  $("confirm-error").hidden = true;
  const d = /** @type {HTMLDialogElement} */ ($("confirm-sheet"));
  d.showModal();
  $("confirm-title").focus();
}

$("confirm-cancel").addEventListener("click", () => {
  if (isAriaDisabled($("confirm-cancel"))) return;
  /** @type {HTMLDialogElement} */ ($("confirm-sheet")).close();
});
// Iris S3 / Wren: while Approve is in flight, Escape can't close the sheet (the result must be shown).
$("confirm-sheet").addEventListener("cancel", (e) => { if ($("confirm-approve").hasAttribute("aria-busy")) e.preventDefault(); });
$("confirm-sheet").addEventListener("close", () => {
  const trigger = document.getElementById("review-approve");
  if (state.view === "review" && trigger && document.body.contains(trigger)) trigger.focus();
});
// Enter on the dialog never approves (buttons are type=button, no form).
$("confirm-sheet").addEventListener("keydown", (e) => { if (e.key === "Enter" && e.target === $("confirm-sheet")) e.preventDefault(); });

$("confirm-approve").addEventListener("click", async () => {
  const id = state.review?.id;
  const data = state.review?.data;
  const btn = /** @type {HTMLButtonElement} */ ($("confirm-approve"));
  const cancel = /** @type {HTMLButtonElement} */ ($("confirm-cancel"));
  const n = data.files.length;
  if (isAriaDisabled(btn) || btn.hasAttribute("aria-busy")) return;
  // Iris S4: aria-disabled, not disabled, so focus stays on the button through the request.
  setAriaDisabled(btn, true);
  setAriaDisabled(cancel, true);
  btn.setAttribute("aria-busy", "true");
  btn.textContent = t("confirm.approving");
  announce(t("confirm.approving"));
  const sheet = /** @type {HTMLDialogElement} */ ($("confirm-sheet"));
  const fail = (msg) => {
    btn.removeAttribute("aria-busy");
    setAriaDisabled(btn, !navigator.onLine);
    setAriaDisabled(cancel, false);
    btn.textContent = t("confirm.approve", { n });
    btn.focus(); // Iris S4
    const err = $("confirm-error");
    err.textContent = msg;
    err.hidden = false;
    alertText(msg);
  };
  let res;
  try {
    // The id is the only input; contents come from the stored proposal on the server.
    res = await api(`/api/proposals/${encodeURIComponent(id)}/approve`, { method: "POST" });
  } catch (e) {
    if (handleAuthError(e)) { btn.removeAttribute("aria-busy"); setAriaDisabled(cancel, false); return; }
    return fail(navigator.onLine ? t("confirm.error.network") : t("confirm.offline"));
  }
  const body = await res.json().catch(() => ({}));
  btn.removeAttribute("aria-busy");
  setAriaDisabled(cancel, false);
  if (res.ok && body.status === "committed") {
    sheet.close();
    setProposalStatus(id, "committed", body.commitUrl);
    return showResult(n, body.commitUrl);
  }
  if (res.ok && body.status === "conflict") {
    sheet.close();
    setProposalStatus(id, "conflict");
    return showReviewBanner("conflict", { reason: body.reason }); // the banner alerts once (Iris S6)
  }
  if (res.status === 409) {
    sheet.close();
    if (body.status === "committed") { setProposalStatus(id, "committed", body.commitUrl); return showResult(n, body.commitUrl); }
    if (body.status) setProposalStatus(id, body.status, body.commitUrl);
    return showReviewBanner(body.status ?? "rejected", body);
  }
  if (res.status === 422) {
    sheet.close();
    return showReviewBanner("not_allowed", body);
  }
  fail(t("confirm.error.generic"));
});

let mayBeLiveTimer = 0;
function showResult(n, commitUrl) {
  $("result-title").textContent = t("result.title", { n });
  const link = /** @type {HTMLAnchorElement} */ ($("result-commit"));
  link.href = /^https:\/\//.test(commitUrl ?? "") ? commitUrl : "#";
  link.hidden = !commitUrl;
  $("result-status-text").textContent = t("result.deploying");
  $("result-status").querySelector(".spinner")?.removeAttribute("hidden");
  clearTimeout(mayBeLiveTimer);
  mayBeLiveTimer = window.setTimeout(() => {
    $("result-status-text").textContent = t("result.mayBeLive");
    $("result-status").querySelector(".spinner")?.setAttribute("hidden", "");
  }, 180_000);
  showView("result", { replace: true });
  announce(t("result.committed", { n }));
}
$("result-back").addEventListener("click", backToChat);

// ------------------------------------------------------------------ go

boot();
