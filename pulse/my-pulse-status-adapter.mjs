import * as pulseStatus from "./my-pulse-status.mjs";
import { stageAccount } from "./stage-account.mjs?v=20261227-account-retry-v2";
const { authedPost, checkAllStatuses, STATE_LABELS } = pulseStatus;
// A cached copy of the existing status module may not have the avatar export yet.
const renderMemberAvatar = pulseStatus.renderMemberAvatar ?? ((host, _raw, fallback) => {
  if (host) host.textContent = fallback;
});
const buttons = document.querySelectorAll("[data-recheck]");
const slots = document.querySelectorAll("[data-platform]");
const checked = document.querySelector("#checkedAt");
async function start() {
  const actor = await stageAccount();
  if (!actor) {
    // Honest signed-out state: never leave the frozen "Not checked"
    // placeholders looking like a broken signed-in page.
    buttons.forEach(button => button.hidden = true);
    slots.forEach(slot => { slot.textContent = "Sign in to check"; slot.classList.replace("st-on", "st-off"); });
    if (checked) checked.textContent = "Sign in to your NBL account to check your connections.";
    return;
  }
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
start().catch(() => {
  // A failed boot is not a signed-out verdict. Re-check reloads the page
  // so all account consumers, including the Shia control, retry together.
  slots.forEach(slot => {
    slot.textContent = STATE_LABELS.unknown;
    slot.classList.replace("st-on", "st-off");
  });
  if (checked) checked.textContent = "NBL account service could not load. Re-check to retry.";
  buttons.forEach(button => {
    button.hidden = false;
    button.addEventListener("click", () => location.reload(), { once: true });
  });
});
