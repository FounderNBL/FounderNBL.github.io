import { loadFriends, loadMembers } from "/messenger/social-v1.mjs?v=20261206-feed-001";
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
});
