import { stageAccount } from "./stage-account.mjs";
import { authedPost, SOCIAL_API, INSTAGRAM_API } from "./my-pulse-status.mjs";
import { mountMemberInbox, showPulseMemberInbox } from "./member-inbox.mjs?v=20261231-safety-parity";
import { mountInstagramInbox } from "./instagram-inbox.mjs?v=20261228-reviewer-connect";
import { mountUnifiedInbox } from "./unified-inbox.mjs?v=20261228-reviewer-connect";

async function openConnect() {
  const actor = await stageAccount();
  const status = document.querySelector("#socialStatus");
  if (!actor) { status.hidden = true; return; }
  async function invoke(url, payload) {
    if (!actor()) throw new Error("sign_in_required");
    const result = await authedPost(url, payload);
    if (!actor() || !result.ok) {
      const error = new Error(result.reason || "unavailable");
      // Preserve the same safe display fields regular Pulse keeps
      // (messenger/social-v1.mjs secured()), so standalone Connect
      // shows Meta code/trace/source/route instead of dropping them.
      const data = !result.ok && result.data && typeof result.data === "object" ? result.data : {};
      error.metaTrace=typeof data.meta_trace_id==="string"?data.meta_trace_id:"";
      error.metaCode=Number(data.meta_error_code)||0;
      error.metaSubcode=Number(data.meta_error_subcode)||0;
      error.denialSource=["local","provider","provider_unconfirmed"].includes(data.denial_source)?data.denial_source:"";
      error.route=["page","instagram_login"].includes(data.route)?data.route:"";
      throw error;
    }
    return result.data;
  }
  const social = payload => invoke(SOCIAL_API, payload);
  const instagram = (path, payload) => invoke(INSTAGRAM_API + path, payload);
  // A failed identity read must not kill the whole inbox: mount as a
  // regular resident (no Founder-only IG panel) and let each panel
  // surface its own real error.
  let founder = false, igEligible = false;
  try {
    const identity = await social({action:"me"});
    founder = identity.me?.role === "founder";
  } catch { /* panels report their own load errors */ }
  try { igEligible = (await instagram("/inbox/access",{action:"access"})).eligible === true; } catch { igEligible = founder; }
  mountMemberInbox(social, actor);
  if (igEligible) mountInstagramInbox(instagram);
  mountUnifiedInbox({social, instagram, founder: igEligible});
  // Bell is wired once in unified-inbox (global notifications view).
  document.querySelector("#socialApp").hidden = false;
  status.hidden = true;
  const params = new URLSearchParams(location.search);
  const handle = params.get("dm") || "";
  if (/^@?[A-Za-z0-9_-]{2,64}$/.test(handle)) showPulseMemberInbox(handle);
  else document.querySelector(igEligible && params.get("instagram_dm") === "1" ?
    '[data-pulse-inbox="instagram"]' : '[data-pulse-inbox="all"]').click();
}
openConnect().catch(() => {
  document.querySelector("#socialStatus").textContent = "Pulse Connect could not load. Refresh to try again.";
});
