// My Pulse — REAL Beans permissions + resident-owned drafts
// (Founder rules 2 and 3, 2026-12-01).
//
// Permissions: every switch binds to one row in nbl_beans_permissions
// (resident id, provider/account, capability, allowed, updated_at) through
// the nbl-my-pulse Edge Function. Toggling one account never touches
// another row. Defaults: publish "Always asks" (allowed=false), spend
// "Never" (allowed=false). There is NO background monitoring: the function
// refuses background_check allowed=true (background_not_available), and
// the summary below always says Beans checks only when the resident opens
// My Pulse or the inbox, unless a real background permission exists and
// is on — today none exists, so the summary never claims otherwise.
//
// Drafts: every draft is a row in nbl_pulse_drafts owned by the signed-in
// resident (title, body, kind, destination, image, status). Statuses:
// draft -> pending_approval -> approved -> posted. Posting runs through
// the EXISTING Founder-only publish workflow (Pulse PR #12): an approved
// draft is handed off through Pulse issue #72 and the authorized operator
// adds the one request JSON; the workflow returns a receipt. Live posting
// through it is still UNVERIFIED (pending keys + an approved request).
// The function rejects posted_via "server" — there is no direct server
// publish API and nothing here mints a session — and the UI marks a draft
// posted only when the resident confirms they posted it from their own
// signed-in browser, or that the PR #12 workflow receipt was seen.
// Drafts stay OUT of pulse-posts/requests/. Nothing here posts anything.
//
// This module is side-effect free at import time so node --test can import
// the pure helpers without a DOM.

import { FUNCTIONS_BASE, authedPost } from "./my-pulse-status.mjs";

export const MY_PULSE_API = FUNCTIONS_BASE + "/nbl-my-pulse";

export const PROVIDERS = ["pulse", "instagram", "facebook", "tiktok", "gmail"];
export const PROVIDER_LABELS = { pulse: "Pulse", instagram: "Instagram", facebook: "Facebook", tiktok: "TikTok", gmail: "Gmail" };

export const CAPABILITIES = [
  { id: "read_messages", label: "Read messages", offText: "Off — Beans cannot read this account's messages." },
  { id: "draft_replies", label: "Draft replies", offText: "Off — Beans drafts nothing for this account." },
  { id: "prepare_posts", label: "Prepare posts", offText: "Off — Beans prepares nothing for this account." },
  { id: "publish", label: "Publish", offText: "Always asks — Beans never publishes without your approval." },
  { id: "spend", label: "Spend", offText: "Never — Beans never spends anything for this account." },
  { id: "background_check", label: "Check in the background", offText: "Off — Beans checks only when you open My Pulse or the inbox." },
];
export const CAPABILITY_IDS = CAPABILITIES.map((c) => c.id);

export const DRAFT_KINDS = ["beat", "short", "reel", "image", "video"];
export const DRAFT_STATUSES = ["draft", "pending_approval", "approved", "posted"];
export const DRAFT_STATUS_LABELS = {
  draft: "Draft",
  pending_approval: "Waiting for approval",
  approved: "Approved — ready to post",
  posted: "Posted",
};

// Pure validation for one permission write. background_check=true is
// refused here AND on the server: no background worker exists, so no
// record may ever claim Beans monitors in the background.
export function validatePermissionSet(value = {}) {
  if (!PROVIDERS.includes(value.provider)) return { ok: false, reason: "invalid_provider" };
  if (typeof value.accountRef !== "string" || !value.accountRef.trim() || value.accountRef.length > 200) return { ok: false, reason: "invalid_account" };
  if (!CAPABILITY_IDS.includes(value.capability)) return { ok: false, reason: "invalid_capability" };
  if (typeof value.allowed !== "boolean") return { ok: false, reason: "invalid_allowed" };
  if (value.capability === "background_check" && value.allowed === true) return { ok: false, reason: "background_not_available" };
  return { ok: true };
}

export function validateDraft(value = {}) {
  if (typeof value.title !== "string" || value.title.length > 200) return { ok: false, reason: "invalid_title" };
  if (typeof value.body !== "string" || !value.body.trim() || value.body.length > 1500) return { ok: false, reason: "invalid_body" };
  if (!DRAFT_KINDS.includes(value.kind)) return { ok: false, reason: "invalid_kind" };
  if (value.imageUrl && (typeof value.imageUrl !== "string" || !value.imageUrl.startsWith("https://") || value.imageUrl.length > 2000)) return { ok: false, reason: "invalid_image_url" };
  if (value.imageSource && !["provided", "generated", "none"].includes(value.imageSource)) return { ok: false, reason: "invalid_image_source" };
  if (value.status && !["draft", "pending_approval", "approved"].includes(value.status)) return { ok: false, reason: "invalid_status" };
  return { ok: true };
}

// Honest summary derived ONLY from the permission records. It never
// claims background monitoring: unless a background_check row exists and
// is allowed (impossible today — the server refuses it), the text says
// Beans checks only when the resident opens My Pulse or the inbox.
export function permissionSummary(rows = []) {
  const on = (capability) => rows.filter((r) => r.capability === capability && r.allowed === true);
  const names = (list) => [...new Set(list.map((r) => PROVIDER_LABELS[r.provider] || r.provider))].join(", ");
  const backgroundOn = on("background_check").length > 0;
  const lines = [];
  const readers = on("read_messages");
  lines.push(readers.length ? "Beans can read messages from " + names(readers) + "." : "Beans cannot read messages from any account.");
  const drafters = on("draft_replies");
  if (drafters.length) lines.push("Beans can draft replies for " + names(drafters) + " — drafts only, nothing is sent without your approval.");
  const preparers = on("prepare_posts");
  if (preparers.length) lines.push("Beans can prepare posts for " + names(preparers) + ".");
  const publishers = on("publish");
  lines.push(publishers.length ? "Beans may publish for " + names(publishers) + " only where you switched publishing on for that account." : "Beans never publishes without your approval — publishing stays on “Always asks”.");
  lines.push(on("spend").length ? "Spending is switched on for " + names(on("spend")) + "." : "Beans never spends anything — spending stays on “Never”.");
  lines.push(backgroundOn
    ? "Background checking is on where you switched it on, so Beans can check those accounts without you opening My Pulse."
    : "Beans checks only when you open My Pulse or the inbox. There is no background monitoring.");
  return lines.join(" ");
}

async function api(action, body = {}) {
  const r = await authedPost(MY_PULSE_API, { action, ...body });
  if (!r.ok) {
    const error = new Error(r.reason || "my_pulse_unavailable");
    error.reason = r.reason;
    throw error;
  }
  return r.data;
}

function el(tag, className, text) {
  const out = document.createElement(tag);
  if (className) out.className = className;
  if (text !== undefined) out.textContent = String(text);
  return out;
}

// accounts: [{ provider, label, accountRef }] — built from the LIVE status
// results (connected accounts only, plus Pulse itself). One switch group
// per account; toggling one account calls permissions_set for that row
// only and never touches another account.
export function mountBeansPermissions({ root, getAccounts } = {}) {
  const host = root || (typeof document !== "undefined" ? document.querySelector("#myPulseBeansPermissions") : null);
  const summary = typeof document !== "undefined" ? document.querySelector("#myPulseBeansSummary") : null;
  if (!host) return { refresh: async () => null };
  let rows = [];
  let accounts = [];
  async function refresh() {
    accounts = typeof getAccounts === "function" ? getAccounts() : [];
    host.replaceChildren();
    if (!accounts.length) {
      host.append(el("p", "my-pulse-empty", "No connected accounts were found in the live check. Connect an account first, then its Beans switches appear here."));
    }
    try {
      const data = await api("permissions_get", {});
      rows = Array.isArray(data.permissions) ? data.permissions : [];
    } catch {
      rows = [];
      host.append(el("p", "my-pulse-error", "Beans permissions could not be read. The switches below are unavailable until the My Pulse service answers — nothing was changed."));
      if (summary) summary.textContent = permissionSummary([]);
      return rows;
    }
    for (const account of accounts) {
      const group = el("fieldset", "my-pulse-perm-group");
      const legend = el("legend", "my-pulse-perm-account");
      const dot = el("span", "my-pulse-dot my-pulse-dot--" + account.provider);
      dot.setAttribute("aria-hidden", "true");
      legend.append(dot, document.createTextNode(" " + account.label + (account.accountRef && account.accountRef !== account.label ? " — " + account.accountRef : "")));
      group.append(legend);
      for (const cap of CAPABILITIES) {
        const row = rows.find((r) => r.provider === account.provider && r.account_ref === account.accountRef && r.capability === cap.id);
        const allowed = row ? row.allowed === true : false;
        const label = el("label", "my-pulse-switch-row");
        const input = document.createElement("input");
        input.type = "checkbox";
        input.checked = allowed;
        input.setAttribute("aria-label", cap.label + " for " + account.label);
        const text = el("span", "my-pulse-switch-text");
        text.append(el("strong", null, cap.label), el("span", "my-pulse-switch-off", allowed ? "On." : " " + cap.offText));
        label.append(input, text);
        input.addEventListener("change", async () => {
          const next = input.checked;
          const check = validatePermissionSet({ provider: account.provider, accountRef: account.accountRef, capability: cap.id, allowed: next });
          if (!check.ok) {
            input.checked = !next;
            if (summary) summary.textContent = check.reason === "background_not_available" ? "Background checking is not available: there is no background worker, so Beans cannot monitor in the background." : "That permission could not be changed.";
            return;
          }
          input.disabled = true;
          try {
            await api("permissions_set", { provider: account.provider, account_ref: account.accountRef, capability: cap.id, allowed: next });
            rows = rows.filter((r) => !(r.provider === account.provider && r.account_ref === account.accountRef && r.capability === cap.id));
            rows.push({ provider: account.provider, account_ref: account.accountRef, capability: cap.id, allowed: next });
            text.querySelector(".my-pulse-switch-off").textContent = next ? " On." : " " + cap.offText;
            if (summary) summary.textContent = permissionSummary(rows);
          } catch {
            input.checked = !next;
            if (summary) summary.textContent = "That permission could not be saved. Nothing was changed — try again.";
          } finally {
            input.disabled = false;
          }
        });
        group.append(label);
      }
      host.append(group);
    }
    if (summary) summary.textContent = permissionSummary(rows);
    return rows;
  }
  return { refresh, get rows() { return rows; } };
}

// Drafts panel: list the resident's own drafts from the real system,
// save a new draft, move draft -> pending_approval -> approved, and mark
// posted only when the resident confirms they posted it from their own
// signed-in browser, or that the PR #12 publish-workflow receipt was seen.
// There is no server post button: posting runs through the existing
// Founder-only PR #12 workflow via the issue #72 handoff, never from here.
export function mountMyPulseDrafts({ root } = {}) {
  const host = root || (typeof document !== "undefined" ? document.querySelector("#myPulseDrafts") : null);
  if (!host) return { refresh: async () => null };
  const status = typeof document !== "undefined" ? document.querySelector("#myPulseDraftsStatus") : null;
  const say = (message) => { if (status) status.textContent = message; };
  let drafts = [];
  function renderList() {
    const old = host.querySelector(".my-pulse-draft-list");
    if (old) old.remove();
    const list = el("ul", "my-pulse-draft-list");
    if (!drafts.length) {
      list.append(el("li", "my-pulse-empty", "No saved drafts yet. Write one below — it is saved to your account, not just this page."));
    }
    for (const d of drafts) {
      const item = el("li", "my-pulse-draft-row");
      const title = el("strong", null, d.title || "(Untitled draft)");
      const meta = el("span", "my-pulse-draft-meta", (DRAFT_STATUS_LABELS[d.status] || d.status) + " · " + d.kind + (d.image_url ? " · has image" : " · no image yet"));
      const pill = el("span", "my-pulse-pill my-pulse-pill--" + d.status, DRAFT_STATUS_LABELS[d.status] || d.status);
      const actions = el("span", "my-pulse-draft-actions");
      const copy = el("button", null, "Copy text");
      copy.type = "button";
      copy.addEventListener("click", async () => {
        try { await navigator.clipboard.writeText(d.body || ""); say("Draft text copied. Paste it into the Beat composer to post from your signed-in browser."); }
        catch { say("Copy failed — select the draft text manually."); }
      });
      actions.append(copy);
      if (d.status === "draft") {
        const ask = el("button", null, "Send for approval");
        ask.type = "button";
        ask.addEventListener("click", () => void saveStatus(d, "pending_approval"));
        actions.append(ask);
      }
      if (d.status === "pending_approval") {
        const approve = el("button", null, "Approve");
        approve.type = "button";
        approve.addEventListener("click", () => void saveStatus(d, "approved"));
        actions.append(approve);
      }
      if (d.status === "approved") {
        const mark = el("button", null, "I posted it in my browser");
        mark.type = "button";
        mark.addEventListener("click", () => void markPosted(d, "browser"));
        actions.append(mark);
        const viaWorkflow = el("button", null, "Posted via the publish workflow — receipt seen");
        viaWorkflow.type = "button";
        viaWorkflow.addEventListener("click", () => void markPosted(d, "workflow"));
        actions.append(viaWorkflow);
      }
      item.append(title, meta, pill, actions);
      list.append(item);
    }
    host.append(list);
  }
  async function saveStatus(d, nextStatus) {
    try {
      await api("drafts_save", { id: d.id, title: d.title, body: d.body, kind: d.kind, status: nextStatus });
      say(nextStatus === "approved" ? "Draft approved. Post it from your signed-in browser, then mark it posted." : "Draft sent for approval.");
      await refresh();
    } catch { say("That draft could not be updated. Nothing was changed."); }
  }
  async function markPosted(d, postedVia = "browser") {
    try {
      await api("drafts_mark_posted", { id: d.id, posted_via: postedVia });
      say(postedVia === "workflow"
        ? "Marked as posted through the approved publish workflow. This is your confirmation that the workflow receipt was seen — no post ran from this page."
        : "Marked as posted from your browser. This is your own confirmation — no server post ran.");
      await refresh();
    } catch { say("That draft could not be marked posted."); }
  }
  async function refresh() {
    try {
      const data = await api("drafts_list", {});
      drafts = Array.isArray(data.drafts) ? data.drafts : [];
    } catch {
      drafts = [];
      say("Drafts could not be read. Nothing was changed — the My Pulse service is not answering.");
    }
    renderList();
    return drafts;
  }
  const form = host.querySelector("#myPulseDraftForm");
  if (form && !form.dataset.mounted) {
    form.dataset.mounted = "true";
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      const title = form.querySelector("#myPulseDraftTitle")?.value?.trim() || "";
      const body = form.querySelector("#myPulseDraftBody")?.value?.trim() || "";
      const kind = form.querySelector("#myPulseDraftKind")?.value || "beat";
      const imageUrl = form.querySelector("#myPulseDraftImage")?.value?.trim() || "";
      const imageSource = form.querySelector("#myPulseDraftImageSource")?.value || "none";
      const value = { title, body, kind, imageUrl: imageUrl || undefined, imageSource, status: "draft" };
      const check = validateDraft(value);
      if (!check.ok) { say(check.reason === "invalid_body" ? "Write the draft text first (up to 1500 characters, the Beat limit)." : "That draft is not valid: " + check.reason + "."); return; }
      try {
        await api("drafts_save", { title, body, kind, image_url: imageUrl || undefined, image_source: imageSource, status: "draft" });
        form.reset();
        say("Draft saved to your account.");
        await refresh();
      } catch { say("That draft could not be saved. Nothing was saved — try again."); }
    });
  }
  return { refresh, get drafts() { return drafts; } };
}
