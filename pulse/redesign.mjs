// NBL Pulse — redesign wiring only (2026-11-22).
// View switching, composer sheet, appearance, feed search, Live-now
// mirror and the Rehearsal switch. No backend calls, no broadcast or
// send logic here: feeds/composer/inbox stay in social-v1.mjs, Go Live
// stays in live.mjs, business assets stay in business-assets.mjs.
// This module only moves the user between views and toggles UI state.

const $ = (s) => document.querySelector(s);
const $$ = (s) => Array.from(document.querySelectorAll(s));

// --- Views ---
// Feed views show stories + composer trigger + feed. Watch is its own
// center-column section built from the video Beats (see renderWatch);
// it is deliberately NOT a feed view, so the feed-title observer never
// bounces Watch back to Home. Live and Menu are their own center-column
// sections; their panels are hidden by social-v1's selectTab when a feed
// tab is chosen, and hidden here when the user leaves a feed view.
const FEED_VIEWS = new Set(["home", "following", "myposts", "stories", "notifications", "friends", "messages"]);
let currentView = "home";
let feedClickFromWatch = false;
// Assignment 001 GAP 2: remember each feed view's scroll position so
// returning to it lands where the member left off, instead of the top.
const savedFeedScroll = new Map();

function show(el, on) { if (el) el.hidden = !on; }

function switchView(view, opts = {}) {
  const pane = $("#socialApp .pulse-main");
  if (FEED_VIEWS.has(currentView) && view !== currentView) {
    savedFeedScroll.set(currentView, { pageY: window.scrollY, paneY: pane?.scrollTop ?? 0 });
  }
  currentView = view;
  // Desktop scrolls the center pane; compact touch layouts scroll the
  // document. Restore both positions after showing the view.
  const scroll = FEED_VIEWS.has(view) && savedFeedScroll.get(view);
  if (scroll) requestAnimationFrame(() => {
    if (currentView !== view) return;
    if (pane) pane.scrollTop = scroll.paneY;
    window.scrollTo(0, scroll.pageY);
  });
  const app = $("#socialApp");
  show($("#pulseSocialLanes"), ["home","following","watch","friends","live","myposts","stories","notifications"].includes(view));
  show($("#outsidePulse"), view === "home");
  $$("[data-view]").forEach((b) => b.setAttribute("aria-current", b.dataset.view === view ? "page" : "false"));
  // The stories strip sits above the composer on every feed view, prototype
  // order; the Stories view shows the strip on its own.
  show($("#pulseStories"), view === "stories" || view === "home");
  show($("#pulseComposerTrigger"), view === "home" || view === "following" || view === "myposts");
  show($("#pulseWatchNote"), view === "watch");
  show($("#pulseWatchView"), view === "watch");
  if (view === "watch") renderWatch();
  show($("#pulseLiveView"), view === "live");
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
  if (view === "live" || view === "menu" || view === "messages" || view === "stories" || view === "mypulse" || view === "watch") {
    // Keep the center column to one view: social-v1 re-shows the right
    // panel on the next feed click (selectTab owns those three).
    show($("#feedPanel"), false);
    show($("#friendsPanel"), false);
    show($("#messengerPanel"), false);
  }
  // The existing backend selects the data; restore its panel when returning
  // to an already-selected feed without forcing another provider request.
  if (["home","following","myposts","notifications"].includes(view)) {
    show($("#feedPanel"), true); show($("#friendsPanel"), false);
  } else if (view === "friends") {
    show($("#friendsPanel"), true); show($("#feedPanel"), false);
  }
  if (view === "menu" && opts.section) {
    const target = document.getElementById(opts.section);
    if (target) target.scrollIntoView({ block: "start" });
  }
  // The Live client joins an audience call only after this explicit view switch.
  document.dispatchEvent(new CustomEvent("pulse:view-change", { detail: { view } }));
}

// --- Toasts: real feedback only (rehearsal, story-viewer failure). ---
// Other modules signal through a CustomEvent; this module owns the UI.
const toastsRoot = $("#pulseToasts");
function showPulseToast(message) {
  if (!toastsRoot || !message) return;
  const toast = document.createElement("div");
  toast.className = "pulse-toast";
  toast.textContent = message;
  toastsRoot.append(toast);
  setTimeout(() => toast.remove(), 4000);
}
document.addEventListener("pulse:toast", (event) => showPulseToast(event.detail?.message));

// --- Identity mirror: me-chip, tabbar Menu avatar, Menu profile card. ---
// The signed-in identity lives in #identityAvatar / #identityHandle; copy
// it to every [data-avatar-mirror] img and [data-identity-name] label.
// Defaults in the HTML match the existing neutral copy, so nothing shows
// a hardcoded personal name before sign-in.
function mirrorIdentity() {
  const avatar = $("#identityAvatar");
  const handle = $("#identityHandle");
  if (avatar?.src) $$("[data-avatar-mirror]").forEach((img) => { if (img.src !== avatar.src) img.src = avatar.src; });
  if (handle?.textContent) $$("[data-identity-name]").forEach((el) => { if (el.textContent !== handle.textContent) el.textContent = handle.textContent; });
}
const identityBox = $("#identity");
if (identityBox) new MutationObserver(mirrorIdentity).observe(identityBox, { attributes: true, childList: true, characterData: true, subtree: true });
mirrorIdentity();

// --- Watch: feature card + reels grid from the real video Beats. ---
const watchView = $("#pulseWatchView");
const watchFeature = $("#pulseWatchFeature");
const watchGrid = $("#pulseWatchGrid");
function videoCards() {
  return Array.from(document.querySelectorAll("#feedItems .social-card")).filter((card) =>
    card.querySelector("video, iframe, .social-video-embed"));
}
function watchCardTitle(card) {
  const text = (card.querySelector(".social-body")?.textContent || "").trim();
  return text ? text.split("\n")[0].slice(0, 90) : "Video Beat";
}
function watchCardAuthor(card) {
  return (card.querySelector(".social-author")?.textContent || "").trim() || "NBL member";
}
function watchCardMedia(card) {
  const media = card.querySelector(".social-media video, .social-media iframe, .social-media .social-video-embed");
  if (!media) return null;
  // A third-party player is opened only when the member opens its real Beat.
  // Do not clone iframe/embed players into every preview.
  if (media.tagName !== "VIDEO") {
    const placeholder = document.createElement("span");
    placeholder.className = "pulse-watch-preview-placeholder";
    placeholder.textContent = "Open video Beat";
    return placeholder;
  }
  const clone = media.cloneNode(true);
  clone.muted = true;
  clone.preload = "none";
  clone.controls = false;
  clone.removeAttribute("autoplay");
  clone.removeAttribute("id");
  return clone;
}
function watchOpen(card) {
  if (!card?.isConnected) { showPulseToast("This Beat is no longer in your feed."); return; }
  switchView("home");
  requestAnimationFrame(() => {
    if (!card.isConnected) return;
    card.scrollIntoView({ block: "center" });
    const media = card.querySelector("video");
    if (media) { const played = media.play(); if (played) played.catch(() => {}); }
  });
}
function buildWatchFeature(card) {
  const wrap = document.createElement("div");
  wrap.className = "pulse-watch-feature";
  wrap.setAttribute("role", "button");
  wrap.tabIndex = 0;
  const mediaBox = document.createElement("div");
  mediaBox.className = "pulse-watch-feature-media";
  const media = watchCardMedia(card);
  if (media) mediaBox.append(media);
  const body = document.createElement("div");
  body.className = "pulse-watch-feature-body";
  const title = document.createElement("strong");
  title.textContent = watchCardTitle(card);
  const author = document.createElement("span");
  author.textContent = watchCardAuthor(card);
  body.append(title, author);
  wrap.append(mediaBox, body);
  const open = () => watchOpen(card);
  wrap.addEventListener("click", open);
  wrap.addEventListener("keydown", (event) => { if (event.key === "Enter" || event.key === " ") { event.preventDefault(); open(); } });
  return wrap;
}
function buildWatchCard(card) {
  const wrap = document.createElement("button");
  wrap.type = "button";
  wrap.className = "pulse-watch-card";
  const mediaBox = document.createElement("div");
  mediaBox.className = "pulse-watch-card-media";
  const media = watchCardMedia(card);
  if (media) mediaBox.append(media);
  const body = document.createElement("div");
  body.className = "pulse-watch-card-body";
  const title = document.createElement("strong");
  title.textContent = watchCardTitle(card);
  const author = document.createElement("span");
  author.textContent = watchCardAuthor(card);
  body.append(title, author);
  wrap.append(mediaBox, body);
  wrap.addEventListener("click", () => watchOpen(card));
  return wrap;
}
function renderWatch() {
  if (!watchView || !watchFeature || !watchGrid) return;
  const videos = videoCards();
  const empty = $("#pulseWatchEmpty");
  const root = $("#feedItems");
  const forYou = $("#feedTitle")?.textContent?.trim() === "For You";
  const loading = !forYou || Boolean(root?.querySelector(":scope > .hint, :scope > .social-meta"));
  const failed = Boolean(root?.querySelector(":scope > .social-feedback"));
  if (empty) {
    empty.hidden = videos.length !== 0 && forYou;
    empty.textContent = loading ? "Loading video Beats…" : failed
      ? "Videos could not load. Open For You and refresh."
      : "No video Beats in your For You feed yet. Create a video Beat or check back later.";
  }
  if (!forYou || !videos.length) { watchFeature.replaceChildren(); watchGrid.replaceChildren(); return; }
  const [first, ...rest] = videos;
  watchFeature.replaceChildren(buildWatchFeature(first));
  watchGrid.replaceChildren(...rest.map((card) => buildWatchCard(card)));
}
// The feed loads after the view switch; re-render Watch as cards arrive.
const watchFeed = $("#feedItems");
if (watchFeed) new MutationObserver(() => { if (currentView === "watch") renderWatch(); }).observe(watchFeed, { childList: true });

// --- Live view: one-tap banner + recent broadcasts (real panel only). ---
$("#pulseLiveBannerGo")?.addEventListener("click", () => {
  const setup = $("#pulseLiveSetup");
  if (setup && !setup.hidden) { $("#pulseLiveStart")?.click(); return; }
  showPulseToast($("#pulseLiveStatus")?.textContent?.trim() || "Pulse Live is not ready yet.");
});
$("#pulseLiveRecentFind")?.addEventListener("click", () => {
  $("#pulseLiveFindRecording")?.click();
  $("#pulseLive")?.scrollIntoView({ block: "start" });
});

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
  if (view === "connect") { location.assign("/pulse/connect/"); return; }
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
const TITLE_TO_VIEW = { "For You": "home", Following: "following", "My Posts": "myposts", "My Beats": "myposts", Notifications: "notifications", Friends: "friends" };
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
function closeComposer() { if (sheet?.open) { if(typeof sheet.close==="function"){try{sheet.close();}catch{sheet.removeAttribute("open");}}else sheet.removeAttribute("open"); } }
$("#pulseComposerTriggerBtn")?.addEventListener("click", openComposer);
$("#pulseCreateTop")?.addEventListener("click", openComposer);
$("#pulseCreateBottom")?.addEventListener("click", openComposer);
$("#pulseSocialCreate")?.addEventListener("click", openComposer);
$("#pulseComposerClose")?.addEventListener("click", closeComposer);
$("#pulseComposerPost")?.addEventListener("click", () => $("#postForm")?.requestSubmit());
$("#pulseComposerMedia")?.addEventListener("click", () => $("#postMedia")?.click());
$("#pulseComposerGoLive")?.addEventListener("click", () => { closeComposer(); switchView("live"); });
sheet?.addEventListener("click", (event) => { if (event.target === sheet) closeComposer(); });
// Posting continues after submit; close the sheet so the status line at
// the top of the page is visible.
$("#postForm")?.addEventListener("submit", () => closeComposer());

// --- Appearance: Auto / Light / Dark (Menu). Light is the default. ---
const THEME_COLORS = { light: "#ffffff", dark: "#242526" };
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

// --- Live now (right rail + Live view): mirror the real #pulseLiveStatus text. ---
const liveNowStatus = $("#pulseLiveNowStatus");
const liveStatus = $("#pulseLiveStatus");
const liveBadge = $("#pulseLiveBadge");
const liveViewNowText = $("#pulseLiveViewNowText");
const liveViewNowSub = $("#pulseLiveViewNowSub");
const liveViewNowDot = $("#pulseLiveViewNowDot");
const liveTitle = $("#pulseLiveTitle");
function mirrorLive() {
  if (liveNowStatus && liveStatus) liveNowStatus.textContent = liveStatus.textContent || "";
  const card = $("#pulseLiveNow");
  if (card && liveBadge) card.toggleAttribute("data-live", !liveBadge.hidden);
  // Live view row: honest empty state when nobody is live.
  if (liveViewNowText && liveBadge) {
    const isLive = !liveBadge.hidden;
    liveViewNowText.textContent = isLive ? (liveTitle?.textContent?.trim() || "Live now") : "Nobody is live right now";
    if (liveViewNowSub && liveStatus) liveViewNowSub.textContent = liveStatus.textContent || "";
    if (liveViewNowDot) liveViewNowDot.hidden = !isLive;
  }
}
if (liveStatus) new MutationObserver(mirrorLive).observe(liveStatus, { childList: true, characterData: true, subtree: true });
if (liveBadge) new MutationObserver(mirrorLive).observe(liveBadge, { attributes: true, attributeFilter: ["hidden"] });
mirrorLive();

// --- Rehearsal: backstage preview only. The checkbox and note live in
// the Live setup panel. Checking it shows the note and toasts; Go Live
// never calls go-live while it is on (live.mjs gates on the same
// checkbox, and suppresses recording). There is no Facebook checkbox:
// live.mjs hardcodes destination "pulse", so there is no Facebook path
// to wire one to. The Meta status=UNPUBLISHED Page path is a separate
// backend decision, not part of this change.
const rehearsal = $("#pulseLiveRehearsal");
const rehearsalNote = $("#pulseLiveRehearsalNote");
function applyRehearsal() {
  if (!rehearsal) return;
  if (rehearsalNote) rehearsalNote.hidden = !rehearsal.checked;
  if (rehearsal.checked) {
    document.dispatchEvent(new CustomEvent("pulse:toast", { detail: { message: "Rehearsal on — backstage preview only" } }));
  }
}
rehearsal?.addEventListener("change", applyRehearsal);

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
// Register the share-target worker so installed Pulse can receive a
// shared photo/video file, not only links. It caches nothing else.
if("serviceWorker" in navigator&&location.protocol==="https:"){
 navigator.serviceWorker.register("/pulse/sw.js",{scope:"/pulse/"}).catch(()=>{});
}
async function initializeIncomingShare(){
 const params=new URLSearchParams(location.search);
 if(!["share_title","share_text","share_url","shared_file","shared_error"].some(key=>params.has(key)))return;
 const {readSharedBeat}=await import("../messenger/social-video-connect.mjs?v=20261220-explicit-share");
 const intake=await import("./share-intake.mjs?v=20261231-file-share");
 const sharedBeat=readSharedBeat(location.search)||{text:"",video:""};
 // A shared file waits on this device until the signed-in composer
 // takes it; read it once, validate again here, never auto-post.
 let sharedFile=null, sharedError=params.get("shared_error")||"";
 if(params.get("shared_file")==="1"&&"caches" in window){
  try{
   const cache=await caches.open(intake.SHARE_CACHE);
   const slot=await cache.match(intake.SHARE_SLOT);
   if(slot){
    const age=Date.now()-Number(slot.headers.get("x-shared-at")||0);
    if(age>=0&&age<=intake.SHARE_MAX_AGE_MS){
     const blob=await slot.blob();
     const name=decodeURIComponent(slot.headers.get("x-shared-file-name")||"shared-media");
     const candidate=new File([blob],name,{type:blob.type});
     const verdict=intake.validateSharedFile(candidate);
     if(verdict.ok)sharedFile=candidate; else sharedError=verdict.reason;
    }
    // Slot stays until the composer actually takes the file (below),
    // so a sign-in detour or reload cannot lose the share.
   }
  }catch{ sharedError=sharedError||"empty"; }
 }
if(sharedBeat.text||sharedBeat.video||sharedFile||sharedError){
 const guestShareNote=$("#guest > p");
 if(guestShareNote)guestShareNote.textContent="Sign in to review what you shared. Nothing posts automatically.";
 const applySharedBeat=()=>{
  const app=$("#socialApp"), text=$("#postText"), link=$("#videoLink");
  if(!app||app.hidden||!text||!link)return false;
  if(text.value||link.value||$("#postMedia")?.files?.length)return false;
  openComposer();
  text.value=sharedBeat.text; text.dispatchEvent(new Event("input",{bubbles:true}));
  link.value=sharedBeat.video;
  if(sharedBeat.video){$("#pulseComposerExtra").hidden=false;$("#videoLinkArea").hidden=false;}
  if(sharedFile){
   const media=$("#postMedia");
   const transfer=new DataTransfer(); transfer.items.add(sharedFile);
   media.files=transfer.files;
   $("#pulseComposerExtra").hidden=false;
   media.dispatchEvent(new Event("change",{bubbles:true}));
   const note=$("#mediaSelection");
   if(note)note.textContent="Shared "+(sharedFile.type.startsWith("video/")?"video":"photo")+" ready: "+sharedFile.name+". Review it, add a caption, then Publish Beat when you are ready. Nothing posts automatically.";
  }
  if(sharedError){
   const note=$("#mediaSelection");
   if(note){$("#pulseComposerExtra").hidden=false;note.textContent=intake.sharedFileErrorMessage(sharedError);}
  }
  $("#videoShareRights").checked=false;
  if("caches" in window)void caches.open(intake.SHARE_CACHE).then(cache=>cache.delete(intake.SHARE_SLOT)).catch(()=>{});
  const clean=new URL(location.href);
  for(const key of ["share_title","share_text","share_url","shared_file","shared_error"])clean.searchParams.delete(key);
  history.replaceState(history.state,"",clean);
  return true;
 };
 if(!applySharedBeat()){
  const app=$("#socialApp");
  if(app){const watch=new MutationObserver(()=>{if(applySharedBeat())watch.disconnect();});watch.observe(app,{attributes:true,attributeFilter:["hidden"]});}
 }
}

}
void initializeIncomingShare().catch(error=>console.warn("Pulse incoming share unavailable",error));

// Open the existing authenticated composer from the standalone visual shell.
if(new URLSearchParams(location.search).get("compose")==="1"){const app=document.querySelector("#socialApp");const openWhenReady=()=>{if(!app||app.hidden)return false;openComposer();return true;};if(!openWhenReady()&&app){const observer=new MutationObserver(()=>{if(openWhenReady())observer.disconnect();});observer.observe(app,{attributes:true,attributeFilter:["hidden"]});}}
