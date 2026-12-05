// Optional incoming sharing must not prevent core navigation from starting.
// NBL Pulse — redesign wiring only (2026-11-22).
// View switching, composer sheet, appearance, feed search, Live-now
// mirror and the Rehearsal switch. No backend calls, no broadcast or
// send logic here: feeds/composer/inbox stay in social-v1.mjs, Go Live
// stays in live.mjs, business assets stay in business-assets.mjs.
// This module only moves the user between views and toggles UI state.

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

// --- Views ---
// Feed views show stories + composer trigger + feed. Watch is the For You
// feed filtered to video posts (see .pulse-watch-filter). Live and Menu
// are their own center-column sections; their panels are hidden by
// social-v1's selectTab when a feed tab is chosen, and hidden here when
// the user leaves a feed view.
const FEED_VIEWS = new Set(["home", "following", "myposts", "watch", "stories", "notifications", "friends", "messages"]);
let currentView = "home";
let feedClickFromWatch = false;

function show(el, on) { if (el) el.hidden = !on; }

function switchView(view, opts = {}) {
  currentView = view;
  const app = $("#socialApp");
  $$("[data-view]").forEach((b) => b.setAttribute("aria-current", b.dataset.view === view ? "page" : "false"));
  show($("#pulseStories"), view === "stories");
  show($("#pulseComposerTrigger"), view === "home" || view === "following" || view === "myposts" || view === "watch");
  show($("#pulseWatchNote"), view === "watch");
  show($("#pulseLiveView"), view === "live");
  const livePanel=$("#pulseLive"), liveSlot=$("#pulseLiveView");
  if(view==="live"&&livePanel&&liveSlot&&livePanel.parentElement!==liveSlot)liveSlot.append(livePanel);
  show($("#pulseMenuView"), view === "menu");
  show($("#myPulseView"), view === "mypulse");
  // Website-only native unified inbox: retain existing member and Instagram
  // transports; never duplicate messages or substitute the old iframe.
  if (view !== "messages") {
    show($("#pulseUnifiedInbox"), false);
    show($("#pulseMemberInbox"), false);
    show($("#pulseInstagramInbox"), false);
  }
  if (app) app.classList.toggle("pulse-watch-filter", view === "watch");
  if (view === "live" || view === "menu" || view === "messages" || view === "stories" || view === "mypulse") {
    // Keep the center column to one view: social-v1 re-shows the right
    // panel on the next feed click (selectTab owns those three).
    show($("#feedPanel"), false);
    show($("#friendsPanel"), false);
    show($("#messengerPanel"), false);
  }
  if (view === "menu" && opts.section) {
    const target = document.getElementById(opts.section);
    if (target) target.scrollIntoView({ block: "start" });
  }
  // The Live client joins an audience call only after this explicit view switch.
  document.dispatchEvent(new CustomEvent("pulse:view-change", { detail: { view } }));
}

document.addEventListener("click", (event) => {
  const postLink = event.target.closest('a[href="#postForm"],a[href="#composeTitle"]');
  if (postLink) { event.preventDefault(); openComposer(); return; }
  const storyLink = event.target.closest('a.pulse-nav-stories[href="#pulseStories"]');
  if (storyLink) { event.preventDefault(); switchView("stories"); return; }
  const liveLink = event.target.closest('a[href="#pulseLive"]');
  if (liveLink) { event.preventDefault(); switchView("live"); return; }
  const button = event.target.closest("[data-view]");
  if (!button) {
    const oldShortcut=event.target.closest("#pulseMenuView .pulse-mobile-more [data-feed]");
    if(oldShortcut)switchView(oldShortcut.dataset.feed==="friends"?"friends":"myposts");
    return;
  }
  if (feedClickFromWatch) { feedClickFromWatch = false; return; }
  const view = button.dataset.view;
  if (view === "messages" && button.id !== "pulseUnifiedInboxNav") {
    // The existing inbox nav owns provider-specific permissions and thread
    // lifecycle. Forward only the click; do not send anything ourselves.
    const nativeNav = $("#pulseUnifiedInboxNav");
    if (nativeNav && !nativeNav.hidden) nativeNav.click();
    else location.assign("/messenger/");
    return;
  }
  if (view === "business") {
    // Business-assets owns the toggle; the panel observer below moves
    // the user to the Menu view when the panel opens.
    $("#manageBusinessAssets")?.click();
    return;
  }
  if (view === "watch") {
    // Watch is the real For You feed, video-only. Load it through the
    // Home tab so social-v1 owns the feed state; the flag keeps that
    // programmatic click from switching the view back to Home. Always
    // click: the feed may still be on Messages/Friends even when the
    // title still reads "For You".
    const homeTab = document.querySelector('[data-view="home"][data-feed="foryou"]');
    if (homeTab) {
      feedClickFromWatch = true;
      homeTab.click();
    }
  }
  switchView(view, { section: button.dataset.menuSection });
});

// The feed can change without a view click (e.g. publishing a post moves
// the feed to My Posts). Keep the shortcut highlight honest, except in
// Watch / Live / Menu, where the shown feed intentionally differs.
const TITLE_TO_VIEW = { "For You": "home", Following: "following", "My Posts": "myposts", Notifications: "notifications", Friends: "friends" };
const feedTitle = $("#feedTitle");
if (feedTitle) {
  new MutationObserver(() => {
    const next = TITLE_TO_VIEW[feedTitle.textContent?.trim() || ""];
    if (next && next !== currentView && FEED_VIEWS.has(currentView)) switchView(next);
  }).observe(feedTitle, { childList: true, characterData: true, subtree: true });
}

// --- Composer sheet (the real #postForm, moved into a <dialog>) ---
const sheet = $("#pulseComposerSheet");
function openComposer() {
  if (!sheet) return;
  // Reuse the current website composer and media rights controls, in place.
  // Move the same node once, do not create a second post form.
  const existing = document.querySelector("#socialApp .social-compose");
  if (existing && existing.parentElement !== sheet) {
    sheet.insertBefore(existing, sheet.querySelector(".pulse-sheet-actions"));
  }
  const composer = sheet.querySelector(".social-compose");
  if (composer) composer.hidden = false;
  if (!sheet.open) {
    try { sheet.showModal(); } catch { sheet.setAttribute("open",""); }
  }
  $("#postText")?.focus();
}
function closeComposer() { if (sheet?.open) { if(typeof sheet.close==="function")sheet.close(); else sheet.removeAttribute("open"); } }
$("#pulseComposerTriggerBtn")?.addEventListener("click", openComposer);
$("#pulseCreateTop")?.addEventListener("click", openComposer);
$("#pulseCreateBottom")?.addEventListener("click", openComposer);
$("#pulseComposerClose")?.addEventListener("click", closeComposer);
$("#pulseComposerPost")?.addEventListener("click", () => $("#postForm")?.requestSubmit());
$("#pulseComposerMedia")?.addEventListener("click", () => $("#postMedia")?.click());
$("#pulseComposerGoLive")?.addEventListener("click", () => { closeComposer(); switchView("live"); });
sheet?.addEventListener("click", (event) => { if (event.target === sheet) closeComposer(); });
// Posting continues after submit; close the sheet so the status line at
// the top of the page is visible.
$("#postForm")?.addEventListener("submit", () => closeComposer());

// --- Appearance: Auto / Light / Dark (Menu). Light is the default. ---
const THEME_COLORS = { light: "#ffffff", dark: "#0a0716" };
function applyTheme(value) {
  const theme = ["auto", "light", "dark"].includes(value) ? value : "light";
  document.documentElement.dataset.theme = theme;
  try { localStorage.setItem("pulse-appearance", theme); } catch {}
  $$("[data-appearance]").forEach((b) => b.setAttribute("aria-checked", String(b.dataset.appearance === theme)));
  const meta = document.querySelector('meta[name="theme-color"]');
  if (meta) {
    meta.content = theme === "dark" ? THEME_COLORS.dark
      : theme === "light" ? THEME_COLORS.light
      : (window.matchMedia("(prefers-color-scheme: dark)").matches ? THEME_COLORS.dark : THEME_COLORS.light);
  }
}
$$("[data-appearance]").forEach((b) => b.addEventListener("click", () => applyTheme(b.dataset.appearance)));
try { applyTheme(localStorage.getItem("pulse-appearance") || "light"); } catch { applyTheme("light"); }

// --- Feed search: filters the Beats already rendered in #feedItems. ---
const searchInput = $("#pulseSearch");
let searchNote = null;
function applySearch() {
  const query = (searchInput?.value || "").trim().toLowerCase();
  const app = $("#socialApp");
  const items = $("#feedItems");
  if (!app || !items) return;
  app.classList.toggle("pulse-search-active", query.length > 0);
  let visible = 0;
  items.querySelectorAll(".social-card").forEach((card) => {
    const match = !query || (card.textContent || "").toLowerCase().includes(query);
    card.classList.toggle("pulse-search-hide", !match);
    if (match) visible += 1;
  });
  if (query && visible === 0) {
    if (!searchNote) {
      searchNote = document.createElement("p");
      searchNote.className = "pulse-search-empty";
      searchNote.textContent = "No Beats in this feed match your search.";
    }
    if (!searchNote.isConnected) items.append(searchNote);
  } else if (searchNote?.isConnected) {
    searchNote.remove();
  }
}
searchInput?.addEventListener("input", applySearch);
// An async account/feed initialization must not leak feed panels into a
// private My Pulse view. Native feed buttons still restore them on click.
for (const pane of ["#feedPanel","#friendsPanel","#messengerPanel"]) {
  const element=$(pane);
  if(element)new MutationObserver(()=>{
    if(currentView==="mypulse"&&!element.hidden)element.hidden=true;
  }).observe(element,{attributes:true,attributeFilter:["hidden"]});
}
const feedItems = $("#feedItems");
if (feedItems) new MutationObserver(applySearch).observe(feedItems, { childList: true });
$("#pulseSearchToggle")?.addEventListener("click", () => {
  const bar = document.querySelector(".pulse-topbar");
  const open = bar?.classList.toggle("pulse-search-open");
  $("#pulseSearchToggle")?.setAttribute("aria-expanded", String(Boolean(open)));
  if (open) searchInput?.focus();
});

// --- Live now (right rail): mirror the real #pulseLiveStatus text. ---
const liveNowStatus = $("#pulseLiveNowStatus");
const liveStatus = $("#pulseLiveStatus");
const liveBadge = $("#pulseLiveBadge");
function mirrorLive() {
  if (liveNowStatus && liveStatus) liveNowStatus.textContent = liveStatus.textContent || "";
  const card = $("#pulseLiveNow");
  if (card && liveBadge) card.toggleAttribute("data-live", !liveBadge.hidden);
}
if (liveStatus) new MutationObserver(mirrorLive).observe(liveStatus, { childList: true, characterData: true, subtree: true });
if (liveBadge) new MutationObserver(mirrorLive).observe(liveBadge, { attributes: true, attributeFilter: ["hidden"] });
mirrorLive();

// --- Legacy Muse prototype rehearsal switch (not offered on the live website).
// No new backend flag: onStart already sends facebook_enabled from the
// Facebook checkbox, so an unchecked + disabled checkbox is the whole
// behaviour. live.mjs re-asserts the checkbox from its own poll, so
// re-apply while Rehearsal is on.
const rehearsal = $("#pulseLiveRehearsal");
const facebookBox = $("#pulseLiveFacebook");
const rehearsalNote = $("#pulseLiveRehearsalNote");
function applyRehearsal() {
  if (!rehearsal || !facebookBox) return;
  if (rehearsal.checked) {
    facebookBox.checked = false;
    facebookBox.disabled = true;
    if (rehearsalNote) rehearsalNote.hidden = false;
  } else {
    if (rehearsalNote) rehearsalNote.hidden = true;
    // Re-enable only if the Page is configured (live.mjs shows the
    // "requires your connected official Page" note when it is not).
    facebookBox.disabled = $("#pulseLiveFacebookNote") ? !$("#pulseLiveFacebookNote").hidden : false;
  }
}
rehearsal?.addEventListener("change", applyRehearsal);
if (facebookBox) new MutationObserver(() => { if (rehearsal?.checked) applyRehearsal(); })
  .observe(facebookBox, { attributes: true, attributeFilter: ["disabled", "checked"] });

// --- Business assets panel: when it opens (button, OAuth return, or
// ?meta_business=), show the Menu view that contains it. ---
const businessPanel = $("#metaBusinessPanel");
if (businessPanel) {
  new MutationObserver(() => { if (!businessPanel.hidden) switchView("menu"); })
    .observe(businessPanel, { attributes: true, attributeFilter: ["hidden"] });
}

// --- Initial view from the URL (social-v1 owns the feed itself). ---
const params = new URLSearchParams(location.search);
if (params.get("view") === "mypulse") switchView("mypulse");
else if (params.get("view") === "live") switchView("live");
else if (params.get("messages") === "1") switchView("messages");
else if (params.has("facebook_connect") || params.get("meta_business") === "connected" || params.get("meta_business") === "error") switchView("menu");
else switchView("home");

// Current site keeps Meta business authorization outside the feed views.
$("#pulseBusinessOpen")?.addEventListener("click", () => {$("#manageBusinessAssets")?.click();$("#metaBusinessPanel")?.scrollIntoView({block:"start"});});
document.addEventListener("pulse:member-inbox-open", () => switchView("messages"));

// Keep the real optional Google Insights panel, but make it a Menu setting,
 // not a second dashboard next to the member feed.
const insightsPanel = document.querySelector(".pulse-rail-insights");
const menu = $("#pulseMenuView");
if (insightsPanel && menu && insightsPanel.parentElement !== menu) menu.append(insightsPanel);

// An opt-in push notification opens the actual Live view, not a hidden
// backstage panel. The viewer still joins only after authenticated status.
if(new URL(location.href).searchParams.get("view")==="live"){
 const openLiveFromAlert=()=>switchView("live");
 if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",openLiveFromAlert,{once:true});
 else setTimeout(openLiveFromAlert,0);
}

 // Incoming Android web share: wait for existing signed-in composer, never publish.
async function initializeIncomingShare(){
 if(!["share_title","share_text","share_url"].some(k=>params.has(k)))return;
 const {readSharedBeat}=await import("./share-intake.mjs");
 const sharedBeat=readSharedBeat(location.search);
 if(!sharedBeat)return;
 const applySharedBeat=()=>{
  const app=$("#socialApp"), text=$("#postText"), link=$("#videoLink");
  if(!app||app.hidden||!text||!link)return false;
  if(text.value||link.value||$("#postMedia")?.files?.length)return false;
  openComposer();
  text.value=sharedBeat.text; text.dispatchEvent(new Event("input",{bubbles:true}));
  link.value=sharedBeat.video;
  if(sharedBeat.video){$("#pulseComposerExtra").hidden=false;$("#videoLinkArea").hidden=false;}
  $("#videoShareRights").checked=false;
  const clean=new URL(location.href);
  for(const key of ["share_title","share_text","share_url"])clean.searchParams.delete(key);
  history.replaceState(history.state,"",clean);
  return true;
 };
 if(!applySharedBeat()){
  const app=$("#socialApp");
  if(app){const watch=new MutationObserver(()=>{if(applySharedBeat())watch.disconnect();});watch.observe(app,{attributes:true,attributeFilter:["hidden"]});}
 }
}

void initializeIncomingShare().catch(error=>console.warn("Pulse incoming share unavailable",error));
