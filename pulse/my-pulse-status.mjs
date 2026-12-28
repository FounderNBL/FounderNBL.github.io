// My Pulse — LIVE connection-status reads (Founder rule 1, 2026-12-01).
//
// Every status shown here is read from the actual connection system at
// runtime, when the My Pulse view opens (and again on Re-check). Nothing
// is a frozen label from old information, and nothing is rendered as a
// verdict unless the live endpoint actually answered:
//
//   Pulse     POST nbl-social {action:"me"} — the signed-in session itself.
//   Instagram POST nbl-instagram-connect/inbox/check {action:"check"} — the
//             same live probe the Instagram inbox panel uses (ready +
//             pageAccess + inboxRead all "verified"). Founder-only: a 403
//             means "unknown — Founder-only check", never "not connected".
//   Facebook  POST nbl-meta-business {action:"status"} — the real status
//             action (saved connection row + expiry + asset counts). NOT
//             the GET ?action=health probe, which only reports that the
//             Meta app id is configured and proves no connection.
//   TikTok    POST nbl-tiktok-connect {action:"connection"} in BOTH modes
//             (sandbox + production). Connected if either mode has a grant.
//   Gmail     POST nbl-connect {operation:"status"} — the same status call
//             the Messenger Gmail preview already uses; connected when the
//             returned connections list contains provider "gmail".
//
// States are only: checking / connected / not_connected / unknown. A
// failed, timed-out, forbidden or unconfigured read is "unknown" with the
// reason, never a stale red or green. No status is cached across visits:
// each open re-reads. No tokens, message bodies or private data are read
// or rendered here — only connected/not-connected/unknown per platform.
//
// This module is side-effect free at import time so node --test can import
// the pure mapping/check functions without a DOM.

export const FUNCTIONS_BASE = "https://tvypdakofcrlvnwporhh.supabase.co/functions/v1";
export const SOCIAL_API = FUNCTIONS_BASE + "/nbl-social";
export const INSTAGRAM_API = FUNCTIONS_BASE + "/nbl-instagram-connect";
export const FACEBOOK_PAGE_API = FUNCTIONS_BASE + "/nbl-meta-page-inbox";
export const META_BUSINESS_API = FUNCTIONS_BASE + "/nbl-meta-business";
export const TIKTOK_API = FUNCTIONS_BASE + "/nbl-tiktok-connect";
export const NBL_CONNECT_API = FUNCTIONS_BASE + "/nbl-connect";
export const CHECK_TIMEOUT_MS = 10000;

// Platform identity colors are functional, never decorative themes:
// the color IS the platform. (Founder color rule, 2026-12-01.)
export const PLATFORMS = [
  { id: "pulse", label: "Pulse", color: "pulse" },
  { id: "instagram", label: "Instagram", color: "instagram" },
  { id: "facebook", label: "Facebook", color: "facebook" },
  { id: "tiktok", label: "TikTok", color: "tiktok" },
  { id: "gmail", label: "Gmail", color: "gmail" },
];

export const STATE_LABELS = {
  checking: "Checking…",
  connected: "Connected",
  not_connected: "Not connected",
  unknown: "Unknown — check again",
};

// Outcome shape from one live probe:
//   { ok: boolean, status?: number, reason?: string, connected?: boolean,
//     label?: string, detail?: string }
// mapPlatformStatus turns it into a rendered state. The ONLY inputs are
// the live answer and the platform id — there is no stored verdict.
export function mapPlatformStatus(platformId, outcome = {}) {
  const platform = PLATFORMS.find((p) => p.id === platformId) || { id: platformId, label: platformId };
  if (outcome.error === "sign_in_required" || outcome.reason === "sign_in_required") {
    return { platform: platform.id, label: platform.label, state: "unknown", note: "Sign in to your NBL account to check this connection." };
  }
  if (!outcome.ok) {
    if (outcome.status === 403) {
      return { platform: platform.id, label: platform.label, state: "unknown", note: platform.id === "instagram" ? "This check is Founder-only, so My Pulse cannot read it for this account." : "Access was refused for this check, so the status is unknown." };
    }
    if (outcome.reason === "environment_not_configured") {
      return { platform: platform.id, label: platform.label, state: "unknown", note: "This connection is not configured in the current environment." };
    }
    return { platform: platform.id, label: platform.label, state: "unknown", note: "The live check did not answer. Nothing is assumed from older information." };
  }
  if (outcome.connected === true) {
    return { platform: platform.id, label: platform.label, state: "connected", note: outcome.detail || "Verified just now from the live connection system." };
  }
  if (outcome.connected === false) {
    return { platform: platform.id, label: platform.label, state: "not_connected", note: outcome.detail || "No live connection was found for this account." };
  }
  return { platform: platform.id, label: platform.label, state: "unknown", note: "The live check answered without a clear connected state." };
}

// One live probe per platform. `post` is (url, body) => Promise<{ok, status, reason, data}>.
// Every probe is isolated: one platform failing never blocks the others,
// and a failure always becomes "unknown", never a frozen verdict.
export async function checkAllStatuses(post) {
  const calls = {
    pulse: (async () => {
      const r = await post(SOCIAL_API, { action: "me" });
      return { ok: r.ok, status: r.status, reason: r.reason, connected: r.ok ? Boolean(r.data && r.data.me) : undefined, detail: r.ok && r.data && r.data.me && r.data.me.handle ? "Signed in as @" + String(r.data.me.handle).slice(0, 64) + "." : undefined };
    })(),
    instagram: (async () => {
      const r = await post(INSTAGRAM_API + "/inbox/check", { action: "check" });
      const ready = r.ok && r.data && r.data.ready === true && r.data.pageAccess === "verified" && r.data.inboxRead === "verified";
      return { ok: r.ok, status: r.status, reason: r.reason, connected: r.ok ? ready : undefined, detail: ready && r.data && r.data.hasAccessibleConversations ? "Meta verified @nbl_world inbox access; at least one conversation is accessible." : ready ? "Meta verified @nbl_world inbox access." : undefined };
    })(),
    facebook: (async () => {
      const r = await post(META_BUSINESS_API, { action: "status" });
      return { ok: r.ok, status: r.status, reason: r.reason, connected: r.ok ? r.data.connected === true : undefined, detail: r.ok && r.data ? "Business assets on record: " + Number(r.data.business_count || 0) + " businesses, " + Number(r.data.page_count || 0) + " Pages, " + Number(r.data.instagram_count || 0) + " Instagram accounts." : undefined };
    })(),
    tiktok: (async () => {
      const results = await Promise.allSettled([post(TIKTOK_API, { action: "connection", mode: "sandbox" }), post(TIKTOK_API, { action: "connection", mode: "production" })]);
      const settled = results.map((x) => (x.status === "fulfilled" ? x.value : { ok: false, reason: "unavailable" }));
      if (settled.every((r) => r.reason === "environment_not_configured")) {
        return { ok: false, reason: "environment_not_configured" };
      }
      const connected = settled.find((r) => r.ok && r.data && r.data.connected === true);
      const answered = settled.some((r) => r.ok);
      if (!answered) {
        const first = settled.find((r) => !r.ok) || {};
        return { ok: false, status: first.status, reason: first.reason || "unavailable" };
      }
      return { ok: true, connected: Boolean(connected), detail: connected && connected.data.label ? "Connected as " + String(connected.data.label).slice(0, 100) + "." : undefined };
    })(),
    gmail: (async () => {
      const r = await post(NBL_CONNECT_API, { operation: "status" });
      const list = r.ok && Array.isArray(r.data && r.data.connections) ? r.data.connections : [];
      return { ok: r.ok, status: r.status, reason: r.reason, connected: r.ok ? list.some((c) => c && c.provider === "gmail") : undefined, detail: r.ok ? "Read from your NBL Account connections." : undefined };
    })(),
  };
  const keys = Object.keys(calls);
  const settled = await Promise.allSettled(keys.map((k) => calls[k]));
  const checkedAt = new Date().toISOString();
  return {
    checkedAt,
    results: keys.map((platformId, i) => {
      const outcome = settled[i].status === "fulfilled" ? settled[i].value : { ok: false, reason: "unavailable" };
      return mapPlatformStatus(platformId, outcome);
    }),
  };
}

// Authenticated POST using the signed-in Clerk session the Pulse shell
// already loaded. No key is minted or stored here: if there is no signed-in
// session, the caller gets sign_in_required and every status is unknown.
export async function authedPost(url, body) {
  const clerk = typeof window !== "undefined" ? window.Clerk : undefined;
  if (!clerk || !clerk.isSignedIn || !clerk.session) {
    return { ok: false, reason: "sign_in_required" };
  }
  let token = "";
  try {
    token = await clerk.session.getToken();
  } catch {
    return { ok: false, reason: "sign_in_required" };
  }
  if (!token) return { ok: false, reason: "sign_in_required" };
  let response;
  try {
    response = await fetch(url, {
      method: "POST",
      headers: { authorization: "Bearer " + token, "content-type": "application/json" },
      body: JSON.stringify(body),
      cache: "no-store",
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    });
  } catch {
    return { ok: false, reason: "unavailable" };
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.ok === false) {
    return { ok: false, status: response.status, reason: typeof data.reason === "string" ? data.reason : "unavailable", data };
  }
  return { ok: true, status: response.status, data };
}

// Authenticated GET twin of authedPost for read-only Founder endpoints
// (Facebook Page inbox status/threads/messages). Same Clerk session, no
// key minted or stored, no-store, bounded timeout.
export async function authedGet(url) {
  const clerk = typeof window !== "undefined" ? window.Clerk : undefined;
  if (!clerk || !clerk.isSignedIn || !clerk.session) {
    return { ok: false, reason: "sign_in_required" };
  }
  let token = "";
  try {
    token = await clerk.session.getToken();
  } catch {
    return { ok: false, reason: "sign_in_required" };
  }
  if (!token) return { ok: false, reason: "sign_in_required" };
  let response;
  try {
    response = await fetch(url, {
      method: "GET",
      headers: { authorization: "Bearer " + token },
      cache: "no-store",
      signal: AbortSignal.timeout(CHECK_TIMEOUT_MS),
    });
  } catch {
    return { ok: false, reason: "unavailable" };
  }
  const data = await response.json().catch(() => ({}));
  if (!response.ok || data.ok === false) {
    return { ok: false, status: response.status, reason: typeof data.reason === "string" ? data.reason : "unavailable", data };
  }
  return { ok: true, status: response.status, data };
}

function el(tag, className, text) {
  const out = document.createElement(tag);
  if (className) out.className = className;
  if (text !== undefined) out.textContent = String(text);
  return out;
}

// Render one live check. `onChecked` receives the mapped results so the
// Beans permissions panel can list exactly the accounts that are live.
export function mountMyPulseStatus({ root, onChecked } = {}) {
  const host = root || (typeof document !== "undefined" ? document.querySelector("#myPulseStatusList") : null);
  if (!host) return { refresh: async () => null };
  let generation = 0;
  let lastResults = null;
  function render(results, checkedAt, checking) {
    host.replaceChildren();
    const list = el("ul", "my-pulse-status-list");
    for (const item of results) {
      const row = el("li", "my-pulse-status-row");
      const dot = el("span", "my-pulse-dot my-pulse-dot--" + item.platform);
      dot.setAttribute("aria-hidden", "true");
      const name = el("span", "my-pulse-status-name", item.label);
      const pill = el("span", "my-pulse-pill my-pulse-pill--" + item.state, checking ? STATE_LABELS.checking : STATE_LABELS[item.state]);
      const note = el("span", "my-pulse-status-note", item.note);
      row.append(dot, name, pill, note);
      list.append(row);
    }
    host.append(list);
    const meta = el("p", "my-pulse-status-meta");
    meta.textContent = checking
      ? "Checking live connections…"
      : "Checked " + (checkedAt ? new Date(checkedAt).toLocaleTimeString() : "just now") + " from the live connection system. ";
    const recheck = el("button", "my-pulse-recheck", "Re-check");
    recheck.type = "button";
    recheck.addEventListener("click", () => void refresh());
    meta.append(recheck);
    host.append(meta);
  }
  async function refresh() {
    const gen = ++generation;
    render(PLATFORMS.map((p) => ({ platform: p.id, label: p.label, state: "checking", note: "Reading the live connection system…" })), null, true);
    const checked = await checkAllStatuses(authedPost);
    if (gen !== generation) return null;
    lastResults = checked.results;
    render(checked.results, checked.checkedAt, false);
    if (typeof onChecked === "function") onChecked(checked.results);
    return checked;
  }
  return { refresh, get lastResults() { return lastResults; } };
}

// Member avatars use only URLs from the existing NBL Social avatar contract.
export function memberAvatarUrl(raw) {
  try {
    const u = new URL(String(raw || ""));
    return u.protocol === "https:" &&
      (u.hostname.endsWith(".stream-io-cdn.com") ||
        u.hostname === "newbeansland.org" || u.hostname === "www.newbeansland.org") &&
      !u.username && !u.password ? u.href : null;
  } catch { return null; }
}
export function renderMemberAvatar(host, raw, fallback) {
  if (!host) return;
  const src = memberAvatarUrl(raw);
  host.replaceChildren(document.createTextNode(fallback));
  if (!src) return;
  const img = document.createElement("img");
  img.alt = "";
  img.style.cssText = "width:100%;height:100%;object-fit:cover;border-radius:50%;display:block";
  img.addEventListener("error", () => {
    if (img.parentNode === host) img.replaceWith(document.createTextNode(fallback));
  }, {once:true});
  img.referrerPolicy = "no-referrer";
  host.replaceChildren(img);
  img.src = src;
}
