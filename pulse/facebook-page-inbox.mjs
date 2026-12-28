// Founder-only Facebook PAGE inbox for Pulse Connect.
// Page business messages only — never personal Facebook DMs. Talks only to
// the existing signed Founder-only backend (nbl-meta-page-inbox); no Page
// token, peer ID, or message body goes to analytics, storage, or logs.
// Peer IDs are transport handles: they are never rendered.
const peerIdPattern = /^\d{5,40}$/;
const DAY_MS = 24 * 60 * 60 * 1000;

function el(tag, className, text) {
  const out = document.createElement(tag);
  if (className) out.className = className;
  if (text !== undefined) out.textContent = String(text);
  return out;
}

// Pure: least-data thread summaries. The backend preview body and the peer
// ID are deliberately dropped; only direction + verified time survive.
export function normalizeFacebookThreads(data) {
  return (Array.isArray(data?.threads) ? data.threads : [])
    .filter(thread => peerIdPattern.test(String(thread?.peerId || "")))
    .map(thread => ({
      provider: "facebook",
      id: String(thread.peerId),
      label: "Facebook Page visitor",
      updated: validTime(thread.lastAt) ? String(thread.lastAt) : "",
      source: "Facebook Page",
      direction: thread.direction === "out" ? "out" : "in"
    }));
}

export function validTime(value) {
  const time = Date.parse(String(value || ""));
  return Number.isFinite(time) && time > 0;
}

// Pure: Messenger RESPONSE window from the latest VERIFIED inbound time.
// Malformed, missing, or future timestamps fail closed — never "now".
export function replyWindowState(lastInboundAt, now = Date.now()) {
  const time = Date.parse(String(lastInboundAt || ""));
  if (!Number.isFinite(time) || time <= 0 || time > now) return { open: false, reason: "unverified_inbound_time" };
  if (now - time >= DAY_MS) return { open: false, reason: "messaging_window_closed" };
  return { open: true, closesAt: new Date(time + DAY_MS).toISOString() };
}

// Pure: bounded, safe error copy. Only allowlisted backend reasons map to
// words; anything else is a plain unavailable line. No raw provider payload.
export function facebookErrorText(error) {
  const reason = String(error?.message || error || "");
  if (reason === "founder_required") return "Facebook Page inbox is Founder-only.";
  if (reason === "meta_page_not_configured") return "Facebook Page inbox is not configured yet.";
  if (reason === "messaging_window_closed") return "The 24-hour reply window for this conversation has closed.";
  if (reason === "meta_send_failed" || reason === "meta_send_unconfirmed")
    return "Facebook did not confirm that reply. It was not retried — check the thread before sending again.";
  if (reason === "invalid_message") return "Write a reply first (2000 characters max).";
  if (reason === "sign_in_required") return "Sign in to load the Facebook Page inbox.";
  return "Facebook Page messages could not load.";
}

let showThread = null;
export function showPulseFacebookThread(peerId) {
  if (showThread && peerIdPattern.test(String(peerId || ""))) void showThread(String(peerId));
}

// facebook(path, {method, body}) is supplied by the shell and must throw an
// Error whose message is the backend reason. Reply sends exactly once per
// explicit confirmation; an ambiguous failure is never auto-retried.
export function mountFacebookPageInbox(facebook) {
  const root = document.querySelector("#pulseFacebookInbox");
  if (!root || root.dataset.mounted === "true" || typeof facebook !== "function") return;
  root.dataset.mounted = "true";
  const status = root.querySelector("#pulseFbStatus");
  const list = root.querySelector("#pulseFbConversations");
  const threadBox = root.querySelector("#pulseFbThread");
  const title = root.querySelector("#pulseFbThreadTitle");
  const windowBar = root.querySelector("#pulseFbWindowBar");
  const form = root.querySelector("#pulseFbReplyForm");
  const text = root.querySelector("#pulseFbReplyText");
  const confirmBox = root.querySelector("#pulseFbReplyConfirm");
  const replyStatus = root.querySelector("#pulseFbReplyStatus");
  let currentPeer = "";
  let lastInboundAt = "";
  let sending = false;

  const say = value => { if (status) status.textContent = String(value); };

  async function loadStatus() {
    try {
      const data = await facebook("?action=status");
      if (!data?.configured) { say("Facebook Page inbox is not configured yet."); return false; }
      say(data.receivedPageMessage
        ? "Facebook Page inbox connected. Last Page message received " + new Date(data.lastReceivedAt).toLocaleString() + "."
        : "Facebook Page inbox configured. No Page message has been received yet, so the webhook is not proven.");
      return true;
    } catch (error) { say(facebookErrorText(error)); return false; }
  }

  async function loadThreads() {
    if (!list) return;
    list.replaceChildren(el("p", "social-meta", "Loading Facebook Page conversations…"));
    try {
      const data = await facebook("?action=threads");
      const threads = normalizeFacebookThreads(data);
      list.replaceChildren();
      if (!threads.length) list.append(el("p", "social-meta", "No Facebook Page conversations yet."));
      for (const thread of threads) {
        const button = el("button", "pulse-unified-thread");
        button.type = "button";
        button.dataset.provider = "facebook";
        const avatar = el("span", "pulse-net-avatar", "F");
        avatar.dataset.provider = "facebook";
        avatar.setAttribute("aria-hidden", "true");
        const body = el("span", "pulse-unified-thread-body");
        const top = el("span", "pulse-unified-thread-head");
        top.append(el("strong", null, thread.label), el("small", "pulse-unified-provider", thread.source));
        body.append(top);
        if (thread.updated) body.append(el("small", "social-meta",
          (thread.direction === "out" ? "You replied · " : "Messaged the Page · ") + new Date(thread.updated).toLocaleString()));
        button.append(avatar, body);
        button.addEventListener("click", () => void openThread(thread.id));
        list.append(button);
      }
    } catch (error) {
      list.replaceChildren(el("p", "social-feedback", facebookErrorText(error)));
    }
  }

  function renderWindow() {
    const state = replyWindowState(lastInboundAt);
    if (windowBar) {
      windowBar.hidden = false;
      windowBar.textContent = state.open
        ? "24-hour reply window open until " + new Date(state.closesAt).toLocaleString() + "."
        : "24-hour reply window closed. Replies unlock when this person messages the Page again.";
    }
    if (form) form.hidden = !currentPeer;
    const send = form?.querySelector("button[type=submit]");
    if (send) send.disabled = !state.open || sending;
    if (text) text.disabled = !state.open || sending;
    if (confirmBox) confirmBox.disabled = !state.open || sending;
    return state;
  }

  async function openThread(peerId) {
    currentPeer = peerId;
    lastInboundAt = "";
    if (title) title.textContent = "Facebook Page visitor";
    if (threadBox) threadBox.replaceChildren(el("p", "social-meta", "Loading conversation…"));
    renderWindow();
    try {
      const data = await facebook("?action=messages&peer=" + encodeURIComponent(peerId));
      const messages = (Array.isArray(data?.messages) ? data.messages : [])
        .filter(message => (message?.direction === "in" || message?.direction === "out") && typeof message.body === "string");
      if (threadBox) {
        threadBox.replaceChildren();
        if (!messages.length) threadBox.append(el("p", "social-meta", "No messages in this conversation yet."));
        for (const message of messages) {
          const row = el("div", "pulse-ig-message " + (message.direction === "out" ? "is-out" : "is-in"));
          row.append(el("p", null, message.body.slice(0, 2000)));
          if (validTime(message.sent_at)) row.append(el("small", "social-meta", new Date(message.sent_at).toLocaleString()));
          threadBox.append(row);
          if (message.direction === "in" && validTime(message.sent_at)) lastInboundAt = String(message.sent_at);
        }
      }
    } catch (error) {
      if (threadBox) threadBox.replaceChildren(el("p", "social-feedback", facebookErrorText(error)));
    }
    renderWindow();
  }
  showThread = openThread;

  root.querySelector("#pulseFbRefresh")?.addEventListener("click", () => { void loadStatus(); void loadThreads(); });
  root.querySelector("#pulseFbBack")?.addEventListener("click", () => {
    currentPeer = ""; lastInboundAt = "";
    if (title) title.textContent = "Choose a conversation";
    if (threadBox) threadBox.replaceChildren();
    renderWindow();
  });

  form?.addEventListener("submit", async event => {
    event.preventDefault();
    if (sending || !currentPeer) return;
    const message = String(text?.value || "").trim();
    if (!message || message.length > 2000) { if (replyStatus) replyStatus.textContent = facebookErrorText(new Error("invalid_message")); return; }
    if (!confirmBox?.checked) { if (replyStatus) replyStatus.textContent = "Check the confirmation box to send this exact reply."; return; }
    if (!replyWindowState(lastInboundAt).open) { if (replyStatus) replyStatus.textContent = facebookErrorText(new Error("messaging_window_closed")); return; }
    sending = true;
    renderWindow();
    if (replyStatus) replyStatus.textContent = "Sending…";
    try {
      const data = await facebook("?action=reply&peer=" + encodeURIComponent(currentPeer),
        { method: "POST", body: { text: message } });
      if (data?.sent !== true) throw new Error("meta_send_unconfirmed");
      if (text) text.value = "";
      if (confirmBox) confirmBox.checked = false;
      if (replyStatus) replyStatus.textContent = data.historySaved === false
        ? "Reply sent by Facebook. Local history did not save — do not send it again."
        : "Reply sent.";
      await openThread(currentPeer);
      void loadThreads();
    } catch (error) {
      // Ambiguous outcome: never auto-retry. The confirmation stays
      // unchecked so a second send needs a fresh explicit confirmation.
      if (confirmBox) confirmBox.checked = false;
      if (replyStatus) replyStatus.textContent = facebookErrorText(error);
    } finally {
      sending = false;
      renderWindow();
    }
  });

  void loadStatus();
  void loadThreads();
}
