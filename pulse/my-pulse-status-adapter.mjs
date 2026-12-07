import {renderMemberAvatar} from "./member-avatar.mjs";
import { stageAccount } from "./stage-account.mjs";
import { authedPost, checkAllStatuses, STATE_LABELS } from "./my-pulse-status.mjs";
const buttons = document.querySelectorAll("[data-recheck]");
const slots = document.querySelectorAll("[data-platform]");
const checked = document.querySelector("#checkedAt");
async function start() {
  const actor = await stageAccount();
  if (!actor) { buttons.forEach(button => button.hidden = true); return; }
  let generation = 0;
  async function refresh() {
    const current = ++generation;
    checked.textContent = "";
    slots.forEach(slot => { slot.textContent = STATE_LABELS.checking; slot.classList.replace("st-on", "st-off"); });
    const {checkedAt, results} = await checkAllStatuses(async (url, body) => {
      const response = await authedPost(url, body);
      if (current === generation && actor() && body.action === "me" && response.ok && response.data?.me) {
        const me = response.data.me;
        const fallback = String(me.handle || "?").replace(/^@/, "").charAt(0).toUpperCase() || "?";
        for (const host of document.querySelectorAll(".big-avatar,.avatar-btn")) renderMemberAvatar(host, me.avatarUrl, fallback);
      }
      return response;
    });
    if (current !== generation || !actor()) return;
    for (const {platform, state} of results) {
      for (const slot of slots) if (slot.dataset.platform === platform) {
        slot.textContent = STATE_LABELS[state];
        slot.classList.toggle("st-on", state === "connected");
        slot.classList.toggle("st-off", state !== "connected");
      }
    }
    checked.textContent = "Checked " + new Date(checkedAt).toLocaleTimeString([], {hour:"2-digit",minute:"2-digit"}) + " from the live connection system.";
  }
  buttons.forEach(button => button.addEventListener("click", refresh));
  await refresh();
}
start().catch(() => { checked.textContent = "NBL account service could not load."; buttons.forEach(button => button.hidden = true); });
