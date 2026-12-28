// NBL Pulse unified message center: one private view for supported inboxes.
// Direct messages stay at their existing NBL/Meta providers. No DM content,
// access tokens, or message identifiers are copied to analytics or storage.
import * as pulseStatus from "./my-pulse-status.mjs";
import {showPulseMemberThread} from "./member-inbox.mjs?v=20261223-connect-v1";
import {showPulseInstagramThread} from "./instagram-inbox.mjs?v=20261228-reviewer-connect";
import {normalizeFacebookThreads, showPulseFacebookThread} from "./facebook-page-inbox.mjs?v=20261228-fb-page-reviewer";
export {normalizeFacebookThreads};
// A cached copy of the existing status module may not have the avatar export yet.
const renderMemberAvatar = pulseStatus.renderMemberAvatar ?? ((host, _raw, fallback) => {
  if (host) host.textContent = fallback;
});

const $ = selector => document.querySelector(selector);
const create = (tag, cls, value) => {
  const item = document.createElement(tag);
  if (cls) item.className = cls;
  if (value !== undefined) item.textContent = String(value);
  return item;
};
const memberThreadId = /^[0-9a-f-]{36}$/i;
const instagramThreadId = /^[A-Za-z0-9_=-]{6,512}$/;
const readableDate = value => {
  const time = Date.parse(String(value || ""));
  return Number.isFinite(time) ? new Date(time).toLocaleString() : "";
};
// Avatar initial from the real handle only: no photos are invented.
const initial = label => (String(label || "").replace(/^@/, "").trim().charAt(0) || "?").toUpperCase();

// Pure normalizers: no private message bodies or participant IDs in previews.
export function normalizePulseThreads(data) {
  return (Array.isArray(data?.threads) ? data.threads : [])
    .filter(thread => thread?.thread_type === "direct" && memberThreadId.test(String(thread.id || "")))
    .map(thread => ({
      provider: "pulse", id: String(thread.id),
      label: "@" + String(thread.contactNickname || thread.peer?.handle || "NBL member").slice(0,80),
      updated: String(thread.updated_at || ""), source: "NBL Pulse", avatarUrl: thread.peer?.avatarUrl || null
    }));
}
export function normalizeInstagramThreads(data) {
  return (Array.isArray(data?.conversations) ? data.conversations : [])
    .filter(thread => instagramThreadId.test(String(thread?.id || "")))
    .map(thread => ({
      provider: "instagram", id: String(thread.id),
      label: "@" + String(thread.people?.[0]?.username || "Instagram user").slice(0,80),
      updated: String(thread.updated_at || ""), source: "Instagram · connected"
    }));
}
export function sortConversations(entries) {
  return [...entries].sort((a,b) => {
    const ta = Date.parse(a.updated), tb = Date.parse(b.updated);
    return (Number.isFinite(tb) ? tb : 0) - (Number.isFinite(ta) ? ta : 0);
  });
}

// founder = IG-eligible (Founder or allowlisted reviewer-connect account).
// facebookFounder is separate and Founder-only: IG eligibility alone must
// never show, list, or open Facebook Page conversations.
export function mountUnifiedInbox({social, instagram, facebook = null, founder = false, facebookFounder = false}) {
  const hub = $("#pulseUnifiedInbox");
  const nav = $("#pulseUnifiedInboxNav");
  const member = $("#pulseMemberInbox");
  const ig = $("#pulseInstagramInbox");
  const fb = $("#pulseFacebookInbox");
  const fbAllowed = facebookFounder && facebook && fb;
  const host = $("#pulseInboxThreadHost");
  const list = $("#pulseInboxList");
  const summary = $("#pulseInboxStatus");
  const all = $("#pulseInboxAll");
  const note = $("#pulseInboxProviderNote");
  const refresh = $("#pulseInboxRefresh");
  // Guard BEFORE any hub/ig dereference: a page that loads social-v1.mjs
  // without the inbox hub (e.g. the Pulse Home stage page) must not throw
  // in boot(). mountMemberInbox and mountInstagramInbox already guard
  // first; this keeps mountUnifiedInbox to the same contract.
  if (!hub || !nav || !member || !ig || !host || hub.dataset.mounted === "true") return;
  const placeholder = hub.querySelector("#pulseConnectAllEmpty");
  const search = hub.querySelector("#pulseConnectSearch");
  const searchEmpty = hub.querySelector("#pulseConnectSearchEmpty");
  const pill = hub.querySelector("#pulseConnectPill");
  const pillText = hub.querySelector("#pulseConnectPillText");
  const checkStatus = ig.querySelector("#pulseIgCheckStatus");
  hub.dataset.mounted = "true";
  // Move the two existing, authenticated inboxes into ONE Pulse section.
  // Their proven sending/receiving logic remains the sole message transport.
  host.append(member, ig);
  if (fb) host.append(fb);
  nav.hidden = false;
  const tabs = Array.from(hub.querySelectorAll("[data-pulse-inbox]"));
  let current = "pulse", loading = false, refreshGeneration = 0;
  let recent = [];

  function message(text) { summary.textContent = String(text); }

  const detailsButtons = [
    hub.querySelector("#pulseMemberDetailsBtn"),
    hub.querySelector("#pulseIgDetailsBtn"),
  ];
  let expandedDetailsButton = null;
  function closeDetails(restoreFocus = false) {
    const trigger = expandedDetailsButton;
    expandedDetailsButton = null;
    hub.classList.remove("pulse-connect-details-open");
    trigger?.setAttribute("aria-expanded", "false");
    if (restoreFocus) trigger?.focus();
  }
  function setTab(name) {
    closeDetails();
    current = name;
    // The hub carries the active network so the thread area can tint in
    // that network's color; "all" has no single network.
    hub.dataset.net = name;
    hub.hidden = false;
    all.hidden = name !== "all";
    member.hidden = name !== "pulse";
    ig.hidden = name !== "instagram";
    if (fb) fb.hidden = !(name === "facebook" && fbAllowed);
    // Facebook requires pages_messaging; TikTok requires TikTok Business Messaging API approval.
    note.hidden = !(name === "tiktok") && !(name === "facebook" && !(fbAllowed)) && !(name === "instagram" && !founder);
    for (const tab of tabs) {
      const active = tab.dataset.pulseInbox === name;
      tab.setAttribute("aria-selected", String(active));
      tab.tabIndex = active ? 0 : -1;
    }
    if (name === "facebook" && !(fbAllowed)) {
      note.textContent = "Facebook messages unavailable.";
    } else if (name === "tiktok") {
      note.textContent = "TikTok messages unavailable.";
    } else if (name === "instagram" && !founder) {
      note.textContent = "Instagram inbox unavailable for this account.";
      ig.hidden = true;
    }
    if (name === "pulse" || name === "instagram" && founder || name === "facebook" && fbAllowed) note.hidden = true;
    if (name !== "all") message("");
    member.classList.remove("pulse-new-message");
    // The chat columns stay empty while no panel is visible (All,
    // Facebook, TikTok, or Instagram for non-founders): show the
    // placeholder instead of a blank shell.
    if (placeholder) placeholder.hidden = !(member.hidden && ig.hidden && (!fb || fb.hidden));
    applySearch();
  }

  // Conversation search: client-side over the loaded threads only,
  // matching name/handle/date text already shown on each row. Message
  // bodies are never rendered in the lists, so they are never searched.
  function applySearch() {
    const query = (search?.value || "").trim().toLowerCase();
    const containers = [list, member.querySelector("#pulseMemberThreads"), ig.querySelector("#pulseIgConversations"), fb?.querySelector("#pulseFbConversations")];
    for (const container of containers) {
      if (!container) continue;
      for (const row of container.querySelectorAll("button")) {
        const match = !query || (row.textContent || "").toLowerCase().includes(query);
        row.style.display = match ? "" : "none";
      }
    }
    const active = current === "all" ? list :
      current === "pulse" ? member.querySelector("#pulseMemberThreads") :
      current === "instagram" ? ig.querySelector("#pulseIgConversations") :
      current === "facebook" ? fb?.querySelector("#pulseFbConversations") : null;
    let visible = 0;
    if (active) for (const row of active.querySelectorAll("button")) if (row.style.display !== "none") visible++;
    if (searchEmpty) searchEmpty.hidden = !(query && visible === 0);
  }

  // The connection pill and the Instagram health rows mirror the real
  // Check flow state (#pulseIgCheckStatus): verified, not checked, or
  // check needed. Never a stored verdict, never prototype copy.
  function renderIgHealth() {
    const text = checkStatus?.textContent || "";
    const verified = text.indexOf("Meta verified") === 0;
    const failed = text.indexOf("Instagram inbox NOT ready") === 0 || text.indexOf("Instagram check failed") === 0;
    if (pill) pill.dataset.state = verified ? "ok" : "warn";
    if (pillText) pillText.textContent = verified ? "Instagram · connected" : failed ? "Instagram · check needed" : "Instagram · not checked";
    for (const state of document.querySelectorAll('[data-health="instagram"]')) {
      state.textContent = verified ? "Verified" : failed ? "Check needed" : "Not checked";
    }
  }

  function renderOverview(entries, errors) {
    list.replaceChildren();
    if (!entries.length) {
      list.append(create("p","social-meta",errors.length ?
        "No connected conversations could be loaded." :
        "No conversations yet."));
    }
    for (const entry of entries) {
      const button = create("button","pulse-unified-thread");
      button.type = "button";
      button.dataset.provider = entry.provider;
      const avatar = create("span","pulse-net-avatar",initial(entry.label));
      avatar.dataset.provider = entry.provider;
      avatar.setAttribute("aria-hidden","true");
      if (entry.provider === "pulse") renderMemberAvatar(avatar,entry.avatarUrl,initial(entry.label));
      const body = create("span","pulse-unified-thread-body");
      const top = create("span","pulse-unified-thread-head");
      top.append(create("strong",null,entry.label), create("small","pulse-unified-provider",entry.source));
      body.append(top);
      const date = readableDate(entry.updated);
      if (date) body.append(create("small","social-meta",date));
      button.append(avatar, body);
      button.addEventListener("click", () => {
        if (entry.provider === "pulse") {
          setTab("pulse");
          void showPulseMemberThread(entry.id);
        } else if (entry.provider === "instagram" && founder) {
          setTab("instagram");
          void showPulseInstagramThread(entry.id);
        } else if (entry.provider === "facebook" && fbAllowed) {
          setTab("facebook");
          showPulseFacebookThread(entry.id);
        }
      });
      list.append(button);
    }
    if (errors.length) {
      for (const reason of errors) list.append(create("p","social-feedback",reason));
    }
    message("");
  }

  async function loadOverview() {
    if (loading || hub.hidden || current !== "all") return;
    loading = true;
    const generation = ++refreshGeneration;
    refresh.disabled = true;
    message("Checking your connected messages…");
    const requested = [social({action:"list_threads"})];
    // Track positions: IG eligibility and Facebook Founder access are
    // separate flags now, so either request may be absent.
    let igIndex = -1, fbIndex = -1;
    if (founder) { igIndex = requested.length; requested.push(instagram("/inbox/list",{action:"list"})); }
    if (fbAllowed) { fbIndex = requested.length; requested.push(facebook("?action=threads")); }
    try {
      const results = await Promise.allSettled(requested);
      if (hub.hidden || current !== "all" || generation !== refreshGeneration) return;
      const entries = [];
      const errors = [];
      if (results[0].status === "fulfilled") entries.push(...normalizePulseThreads(results[0].value));
      else errors.push("Pulse member messages could not load.");
      if (founder) {
        if (results[igIndex].status === "fulfilled") entries.push(...normalizeInstagramThreads(results[igIndex].value));
        else errors.push("Instagram DMs could not load.");
      }
      if (fbAllowed) {
        if (results[fbIndex].status === "fulfilled") entries.push(...normalizeFacebookThreads(results[fbIndex].value));
        else errors.push("Facebook Page messages could not load.");
      }
      recent = sortConversations(entries);
      renderOverview(recent,errors);
    } finally {
      loading = false;
      refresh.disabled = false;
    }
  }

  function open(name = "pulse", load = true) {
    setTab(name);
    hub.scrollIntoView({behavior:"smooth",block:"start"});
    if (!load) return;
    if (name === "all") void loadOverview();
    else if (name === "pulse") $("#pulseMemberInboxNav")?.click();
    else if (name === "instagram" && founder) $("#pulseInstagramInboxNav")?.click();
  }

  // "All" overview refreshes like the panels do: poll while visible.
  const overviewPoll = window.setInterval(() => {
    if (!hub.isConnected) { window.clearInterval(overviewPoll); return; }
    if (!hub.hidden && current === "all" && document.visibilityState === "visible") void loadOverview();
  }, 25000);
  nav.addEventListener("click", () => open("pulse"));
  refresh.addEventListener("click", () => { void loadOverview(); });
  for (const tab of tabs) tab.addEventListener("click", () => open(tab.dataset.pulseInbox));
  hub.querySelector("#pulseInboxClose")?.addEventListener("click", () => {
    closeDetails();
    hub.hidden = true; member.hidden = true; ig.hidden = true; nav.focus();
  });
  member.querySelector("#pulseMemberClose")?.addEventListener("click", () => open("pulse"));
  ig.querySelector("#pulseIgClose")?.addEventListener("click", () => open("pulse"));
  fb?.querySelector("#pulseFbClose")?.addEventListener("click", () => open("pulse"));
  // A member's profile Message action and ?dm= links must land in the unified section.
  document.addEventListener("pulse:member-inbox-open", () => {
    setTab("pulse");
    hub.scrollIntoView({behavior:"smooth",block:"start"});
  });

  // Shell wiring: search, bell, New message, details toggle, live IG health.
  search?.addEventListener("input", applySearch);
  if (typeof MutationObserver !== "undefined") {
    // The inbox modules re-render their lists on load and poll; re-apply
    // the active search instead of letting filtered rows come back.
    const listObserver = new MutationObserver(() => { if (search?.value) applySearch(); });
    for (const container of [list, member.querySelector("#pulseMemberThreads"), ig.querySelector("#pulseIgConversations"), fb?.querySelector("#pulseFbConversations")]) {
      if (container) listObserver.observe(container, { childList: true });
    }
    if (checkStatus) new MutationObserver(renderIgHealth).observe(checkStatus, { childList: true, characterData: true, subtree: true });
  }
  renderIgHealth();
  // Bell is a real link to Pulse notifications (no dead button).
  // New message opens the existing member username flow.
  hub.querySelector("#pulseConnectNew")?.addEventListener("click", () => {
    open("pulse");
    member.classList.add("pulse-new-message");
    member.querySelector("#pulseMemberHandle")?.focus();
  });
  for (const button of detailsButtons) button?.addEventListener("click", () => {
    if (expandedDetailsButton === button) return closeDetails(true);
    const panel = document.getElementById(button.getAttribute("aria-controls"));
    if (!panel || !hub.contains(panel)) return;
    closeDetails();
    expandedDetailsButton = button;
    hub.classList.add("pulse-connect-details-open");
    button.setAttribute("aria-expanded", "true");
    panel.querySelector("[data-pulse-close-details]")?.focus();
  });
  for (const button of hub.querySelectorAll("[data-pulse-close-details]")) {
    button.addEventListener("click", () => closeDetails(true));
  }
  hub.addEventListener("keydown", (event) => {
    if (event.key !== "Escape" || !expandedDetailsButton) return;
    event.preventDefault();
    closeDetails(true);
  });
}
