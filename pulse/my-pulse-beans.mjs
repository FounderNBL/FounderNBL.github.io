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
// Muse draft approvals and provider receipts use the existing My Pulse function.
// Ordinary resident draft actions remain separate.

import { FUNCTIONS_BASE, authedPost } from "./my-pulse-status.mjs";

export const MY_PULSE_API = FUNCTIONS_BASE + "/nbl-my-pulse";

// Approval links are navigational only. An absent, ambiguous or invalid
// draft/revision pair never selects a different draft and never authorizes
// a decision. Server-side ownership, exact revision and signed Yes remain.
export function parseMuseApprovalTarget(search = "") {
  const params = new URLSearchParams(search);
  const ids = params.getAll("approve"), revisions = params.getAll("revision");
  if (!ids.length && !revisions.length) return null;
  const id = ids[0] || "", revision = revisions[0] || "";
  const valid = ids.length === 1 && revisions.length === 1 &&
    /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/.test(id) &&
    /^[0-9a-f]{64}$/.test(revision);
  return { valid, id, revision };
}
export function filterApprovalDrafts(drafts, target) {
  const rows = drafts.filter(d => d.kind !== "reply");
  if (!target) return rows;
  if (!target.valid) return [];
  return rows.filter(d => d.id === target.id && d.muse_revision === target.revision &&
    d.destination === "pulse" && !!d.muse_request_id);
}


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
  let museControls;
  const previews = new Set();
  // Persist in-flight actions across manual/automatic list refreshes.
  const museBusy = new Set();
  const museCurrentControls = new Map();
  let refreshGeneration = 0;
  const approvalTarget = parseMuseApprovalTarget(typeof location === "undefined" ? "" : location.search);
  let focusedApproval = false;
  let listingFailed = false;
  const currentActor = () => { const c = typeof window !== "undefined" ? window.Clerk : null; return c?.isSignedIn && c.user?.id ? c.user.id : null; };
  let displayedActor = null, boundClerk = null, detachClerk = null;
  const clearApproval = () => { if (!approvalTarget) return; ++refreshGeneration; drafts = []; displayedActor = null; focusedApproval = false; listingFailed = true; renderList(); };
  function bindApprovalActor() {
    if (!approvalTarget) return;
    const clerk = typeof window !== "undefined" ? window.Clerk : null;
    if (clerk === boundClerk) return;
    if (typeof detachClerk === "function") detachClerk();
    boundClerk = clerk;
    detachClerk = typeof clerk?.addListener === "function" ? clerk.addListener(() => { if (displayedActor && displayedActor !== currentActor()) clearApproval(); }) : null;
  }
  const button = (label, onClick) => {
    const control = el("button", null, label);
    control.type = "button";
    control.addEventListener("click", onClick);
    return control;
  };

  function mountMuseControls() {
    if (museControls) return;
    museControls = el("div", "my-pulse-draft-actions");
    const connect = button("Create or rotate Muse key", async () => {
      if (!window.confirm("Create a Muse key for this account? Rotation revokes the previous key and its pending approvals.")) return;
      connect.disabled = true;
      try {
        const data = await api("muse_grant_create");
        const field = el("input");
        field.type = "password";
        field.readOnly = true;
        field.value = data.token;
        field.setAttribute("aria-label", "One-time Muse key");
        const copyKey = button("Copy Muse key", async () => {
          try {
            await navigator.clipboard.writeText(field.value);
            field.value = "";
            field.remove();
            copyKey.remove();
            done.remove();
            say("Muse key copied. Paste it only into Muse’s private connector Authorization setting.");
          } catch {
            field.type = "text";
            field.select();
          }
        });
        const done = button("Hide key", () => {
          field.value = "";
          field.remove();
          copyKey.remove();
          done.remove();
        });
        museControls.append(field, copyKey, done);
        say("Muse key created for 30 days. Keep it in Muse’s connector secret settings.");
      } catch { say("The Muse key could not be created."); }
      finally { connect.disabled = false; }
    });
    const revoke = button("Revoke Muse key", async () => {
      if (!window.confirm("Revoke Muse access? An already-started provider request can still finish.")) return;
      try { await api("muse_grant_revoke"); say("Muse key revoked."); }
      catch { say("The Muse key could not be revoked."); }
    });
    museControls.append(connect, revoke, button("Refresh drafts and receipts", () => void refresh()));
    const settings=el("details","my-pulse-private-settings");settings.append(el("summary",null,"Advanced connections"),museControls);host.append(settings);
  }

  function renderMuse(item, d, actions) {
    const content = el("p", null, d.body);
    item.append(content);
    if (d.muse_receipt) {
      const receipt = d.muse_receipt;
      const label = receipt.status === "accepted" ? "Published" : "Under review";
      const note = el("span", null, label);
      actions.append(note);
      if (receipt.status === "accepted" && /^mypulse-[0-9a-f]{48}$/.test(receipt.activity_id)) {
        const link = el("a", null, "Open Beat");
        link.href = "/pulse/?post=" + encodeURIComponent(receipt.activity_id);
        actions.append(link);
      }
      return;
    }
    if (d.muse_claimed_at) {
      actions.append(el("span", null, "Confirmation pending"));
      const check=button("Check status",async()=>{check.disabled=true;try{await api("muse_check_status",{draft_id:d.id,revision:d.muse_revision});}catch{say("Confirmation unavailable.");}finally{await refresh();}});
      actions.append(check);return;
    }
    const revision = { draft_id: d.id, revision: d.muse_revision };
    const question = el("p", null, "Is this what you want to post?");
    item.append(question);
    // Per-draft serialization: while any decision/action request for
    // this draft is in flight every control for it is disabled, so a
    // Yes and a No (or Publish now) can never race from this page.
    // Media drafts also stay disabled until the exact preview loads.
    const controls = [];
    const key = d.id;
    let previewReady = !d.muse_media_type;
    // Yes/Publish need the exact preview; No/Changes never wait on it.
    const syncControls = () => controls.forEach(c => {
      c.disabled = museBusy.has(key) || ((c === yes || c === approve) && !previewReady);
    });
    const runExclusive = async (work) => {
      if (museBusy.has(key)) return;
      if (approvalTarget && (!displayedActor || displayedActor !== currentActor())) { clearApproval(); say("Account changed. Sign in again before approving."); return; }
      museBusy.add(key); syncControls();
      try { await work(); }
      finally {
        // Keep every newly rendered row locked through the post-action
        // refresh. The latest row, not only the old detached DOM, is unlocked.
        try { await refresh(); }
        finally { museBusy.delete(key); museCurrentControls.get(key)?.(); }
      }
    };
    const decide = (decision, statement) => runExclusive(async () => {
      try {
        await api("muse_chat_approval_decide", { ...revision, decision, statement });
        say(decision === "yes" ? "Yes recorded. Nova will publish this exact Beat."
          : decision === "no" ? "No recorded. Nothing was posted."
          : "Changes recorded. Tell Nova what to change in chat.");
      } catch (error) {
        // Never claim nothing posted on an ambiguous/already-claimed
        // result: the claim may already have won. Say what is known.
        say(error?.reason === "publish_already_claimed"
          ? "This Beat is already being published. Check its status below — do not tap again."
          : error?.reason === "muse_grant_required"
          ? "Connect the Muse key first (Advanced connections below), then tap Yes again. Nothing was recorded yet."
          : "That decision could not be confirmed. Refresh and check the draft status before tapping again.");
      }
    });
    const yes = button("Yes, post it", () => void decide("yes", "Yes, post it"));
    const no = button("No", () => void decide("no", "No"));
    const changes = button("Make changes", () => {
      const statement = window.prompt("What should Nova change?") || "Make changes";
      void decide("changes", statement.slice(0, 200));
    });
    actions.append(yes, no, changes);
    const approve = button("Publish now instead", () => void runExclusive(async () => {
      try {const result=await api("muse_publish_now",revision);say(result.receipt?.status==="accepted"?"Beat published.":result.receipt?.status==="held"?"Beat is under review.":"Confirmation pending.");}
      catch{say("Publication could not be confirmed. Refresh and check the draft status before tapping again.");}
    }));
    controls.push(yes, no, changes, approve);
    museCurrentControls.set(key, syncControls);
    syncControls();
    async function changeApproval(action, success) {
      try { await api(action, revision); say(success); await refresh(); }
      catch { say("Approval could not be changed. Check Muse access and refresh the draft."); }
    }
    if (d.muse_media_type) {
      const preview = button("Preview media", async () => {
        preview.disabled = true;
        try {
          const previewData = await api("muse_preview", revision);
          if (!item.isConnected || previewData.media_type !== d.muse_media_type) return;
          const bytes = Uint8Array.from(atob(previewData.media_base64), c => c.charCodeAt(0));
          const url = URL.createObjectURL(new Blob([bytes], { type: d.muse_media_type }));
          previews.add(url);
          const video = d.muse_media_type === "video/mp4";
          const media = el(video ? "video" : "img");
          media.style.maxWidth = "100%";
          if (video) media.controls = true;
          else media.alt = "Draft image";
          media.addEventListener(video ? "loadeddata" : "load", () => { previewReady = true; syncControls(); }, { once: true });
          media.addEventListener("error", () => {
            media.remove();
            URL.revokeObjectURL(url);
            previews.delete(url);
            preview.disabled = false;
            say("Preview could not load. Try loading it again before publishing.");
          }, { once: true });
          item.insertBefore(media, actions);
          media.src = url;
        } catch { preview.disabled = false; say("This exact preview could not be loaded."); }
      });
      actions.append(preview);
      // Auto-load the exact preview so Publish enables without hunting:
      // retry across frames until the row is actually connected.
      let previewTries=0;const autoPreview=()=>{if(item.isConnected){preview.click();}else if(++previewTries<120){requestAnimationFrame(autoPreview);}};requestAnimationFrame(autoPreview);
    }
    actions.append(approve);

  }
  function renderList() {
    museCurrentControls.clear();
    const old = host.querySelector(".my-pulse-draft-list");
    if (old) old.remove();
    for (const url of previews) URL.revokeObjectURL(url);
    previews.clear();
    const postDrafts = filterApprovalDrafts(drafts, approvalTarget);
    const list = el("ul", "my-pulse-draft-list");
    if (!postDrafts.length) {
      const message = approvalTarget ? (!approvalTarget.valid ? "This approval link is incomplete or invalid. No decision was made." : listingFailed ? "Could not load this approval. Refresh after signing in; no decision was made." : "This exact draft and revision are not available in your signed-in account’s recent drafts. Ask Nova for the current approval link. No decision was made.") : "No saved drafts yet. Write one below — it is saved to your account, not just this page.";
      list.append(el("li", "my-pulse-empty", message));
    }
    if (approvalTarget) {
      const nav = el("li", "my-pulse-draft-actions");
      const back = el("a", null, "Back to all saved drafts");
      back.href = "/pulse/?runtime=1&view=mypulse&workspace=create";
      nav.append(back); list.append(nav);
    }
    for (const d of postDrafts) {
      const item = el("li", "my-pulse-draft-row");
      if (approvalTarget) {
        item.style.outline = "3px solid #7c3aed";
        if (!focusedApproval) {
          focusedApproval = true;
          requestAnimationFrame(() => { if (item.isConnected) item.scrollIntoView({ block: "center" }); else focusedApproval = false; });
        }
      }
      const title = el("strong", null, d.title || "(Untitled draft)");
      const meta = el("span", "my-pulse-draft-meta", (DRAFT_STATUS_LABELS[d.status] || d.status) + " · " + d.kind + (d.image_url ? " · has image" : " · no image yet"));
      const pill = el("span", "my-pulse-pill my-pulse-pill--" + d.status, DRAFT_STATUS_LABELS[d.status] || d.status);
      const actions = el("span", "my-pulse-draft-actions");
      if (d.muse_request_id || (d.muse_revision && !d.muse_claimed_at && !d.muse_receipt)) {
        item.append(title);renderMuse(item,d,actions);item.append(actions);list.append(item);continue;
      }
      if (d.muse_revision) {
        item.append(title, el("p", null, d.body));
        const receipt=d.muse_receipt;
        actions.append(el("span",null,receipt?.status==="accepted"?"Published":receipt?.status==="held"?"Under review":"Confirmation pending"));
        if(receipt?.status==="accepted" && /^mypulse-[0-9a-f]{48}$/.test(receipt.activity_id)){
          const link=el("a",null,"Open Beat");link.href="/pulse/?post="+encodeURIComponent(receipt.activity_id);actions.append(link);
        }else if(!receipt){
          const check=button("Check status",async()=>{
            check.disabled=true;
            try{await api("drafts_publish",{draft_id:d.id,expected_updated_at:d.updated_at});}
            catch{say("Confirmation unavailable.");}finally{await refresh();}
          });actions.append(check);
        }
        item.append(actions);list.append(item);continue;
      }
      const preview = el("p", null, d.body);
      item.append(title, preview);
      if (d.image_url) {
        const image = el("img");
        image.src = d.image_url; image.alt = "Draft image"; image.style.maxWidth = "100%";
        item.append(image);
      }
      if (d.destination === "pulse" && d.status !== "posted" && ["beat","image"].includes(d.kind)) {
        const publish = button("Publish", async () => {
          publish.disabled = true;
          try {
            const result = await api("drafts_publish", {draft_id:d.id,expected_updated_at:d.updated_at});
            say(result.receipt?.status === "accepted" ? "Beat published." :
              result.receipt?.status === "held" ? "Beat is under review." : "Publication confirmation pending.");
          } catch { say("Publication could not be confirmed. Refresh the draft or check the image upload."); }
          finally { await refresh(); }
        });
        actions.append(publish);
      }
      item.append(pill, actions);
      list.append(item);
    }
    if (approvalTarget) host.insertBefore(list, host.firstChild);
    else host.append(list);
  }
  async function saveStatus(d, nextStatus) {
    try {
      await api("drafts_save", { id: d.id, title: d.title, body: d.body, kind: d.kind, destination: d.destination, image_url: d.image_url, image_source: d.image_source, status: nextStatus });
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
    const generation = ++refreshGeneration;
    bindApprovalActor();
    const actor = approvalTarget ? currentActor() : null;
    if (approvalTarget && (!approvalTarget.valid || !actor)) {
      drafts = []; listingFailed = !actor; displayedActor = null; renderList(); return drafts;
    }
    try {
      const data = await api("drafts_list", {});
      if (generation !== refreshGeneration) return drafts;
      if (approvalTarget && actor !== currentActor()) { clearApproval(); return drafts; }
      if (!Array.isArray(data.drafts)) throw new Error("invalid_drafts_response");
      listingFailed = false;
      displayedActor = actor;
      drafts = data.drafts;
      if(data.can_manage_muse===true) mountMuseControls();
    } catch {
      if (generation !== refreshGeneration) return drafts;
      listingFailed = true;
      displayedActor = null;
      drafts = [];
      say("Drafts could not be read. Nothing was changed — the My Pulse service is not answering.");
    }
    renderList();
    return drafts;
  }
  if (approvalTarget && typeof window !== "undefined") window.addEventListener?.("pagehide", clearApproval);
  const form = host.querySelector("#myPulseDraftForm");
  if (form && approvalTarget) form.hidden = true;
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
