import { stageAccount } from "./stage-account.mjs";
import { authedPost, FUNCTIONS_BASE, SOCIAL_API, INSTAGRAM_API } from "./my-pulse-status.mjs";
import { mountMemberInbox, showPulseMemberInbox } from "./member-inbox.mjs?v=20261209-native-call";
import { mountInstagramInbox } from "./instagram-inbox.mjs?v=20261205-exact-blue-v1";
import { mountUnifiedInbox } from "./unified-inbox.mjs?v=20261209-connect-details";

async function openConnect() {
  const actor = await stageAccount();
  const status = document.querySelector("#socialStatus");
  if (!actor) { status.hidden = true; return; }
  async function invoke(url, payload) {
    if (!actor()) throw new Error("sign_in_required");
    const result = await authedPost(url, payload);
    if (!actor() || !result.ok) throw new Error(result.reason || "unavailable");
    return result.data;
  }
  const social = payload => invoke(SOCIAL_API, payload);
  const instagram = (path, payload) => invoke(INSTAGRAM_API + path, payload);
  const identity = await social({action:"me"});
  const founder = identity.me?.role === "founder";
  mountMemberInbox(social, actor, payload=>invoke(FUNCTIONS_BASE + "/nbl-video", payload));
  if (founder) mountInstagramInbox(instagram);
  mountUnifiedInbox({social, instagram, founder});
  document.querySelector("#pulseConnectBell").onclick = () => location.assign("/pulse/home/?view=notifications");
  document.querySelector("#socialApp").hidden = false;
  status.hidden = true;
  const params = new URLSearchParams(location.search);
  const handle = params.get("dm") || "";
  if (/^@?[A-Za-z0-9_-]{2,64}$/.test(handle)) showPulseMemberInbox(handle);
  else document.querySelector(founder && params.get("instagram_dm") === "1" ?
    '[data-pulse-inbox="instagram"]' : '[data-pulse-inbox="all"]').click();
}
openConnect().catch(() => {
  document.querySelector("#socialStatus").textContent = "Pulse Connect could not load. Refresh to try again.";
});
