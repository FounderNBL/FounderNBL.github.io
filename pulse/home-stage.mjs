import { loadFriends, loadMembers } from "/messenger/social-v1.mjs?v=20261222-friend-requests-visible";
const app = document.querySelector("#socialApp");
function loadRail() {
  if (app.hidden) return;
  observer.disconnect();
  void Promise.allSettled([loadFriends(), loadMembers()]);
}
const observer = new MutationObserver(loadRail);
observer.observe(app, {attributes:true, attributeFilter:["hidden"]});
loadRail();
document.querySelector("#quickPhoto").onclick = () => {
  document.querySelector("#pulseComposerTriggerBtn").click();
  document.querySelector("#pulseComposerMedia").click();
};
document.addEventListener("pulse:view-change", ({detail}) => {
  // Returning from a secondary view can leave the same already-selected feed hidden.
  if (["home", "notifications", "following", "myposts"].includes(detail.view))
    document.querySelector("#feedPanel").hidden = false;
  if (detail.view === "friends") {
    document.querySelector("#friendsPanel").hidden = false;
    document.querySelector("#feedPanel").hidden = true;
  }
});


// Open the actual notifications feed from Pulse Connect after account boot.
if (new URLSearchParams(location.search).get("view")==="notifications") {
  const app=document.querySelector("#socialApp");
  const select=()=>{
    if (!app||app.hidden) return;
    document.querySelector('[data-view="notifications"][data-feed="notification"]')?.click();
    observer?.disconnect();
  };
  const observer=app?new MutationObserver(select):null;
  observer?.observe(app,{attributes:true,attributeFilter:["hidden"]});
  select();
}
// Create story card opens the real Beat composer (no fake story surface).
document.querySelector("#pulseCreateStory")?.addEventListener("click", () => {
  document.querySelector("#pulseComposerTriggerBtn")?.click();
});
