// Shia approved friend requests — Founder-only My Pulse control.
//
// The card is hidden in the markup and only unhidden after the server
// confirms the signed-in account is the Founder (action
// "shia_friend_approved" returns founder_only to everyone else, and
// signed-out callers get sign_in_required before any of this runs).
// Candidates, lane, reason and approvalRef all come from the server's
// approved list — nothing here can invent an approval. Sending calls
// "shia_friend_request" with that exact record, then re-reads the
// approved list to verify the new state. A pending request opens no DM:
// the resident joins the thread only if they accept. Acceptance triggers
// Shia's exact Jamel-approved welcome DM server-side, exactly once; this
// card only reports its state and offers the idempotent Founder retry
// ("shia_welcome_send") if that send ever failed.
import { stageAccount } from "./stage-account.mjs?v=20261227-account-retry-v2";
import { authedPost, SOCIAL_API } from "./my-pulse-status.mjs";

const WELCOME_LABELS = {
  approved_pending_acceptance: "Approved welcome DM ready — sends only if they accept",
  approved_not_sent: "Accepted — approved welcome DM not sent yet",
  sending: "Approved welcome DM sending…",
  sent: "Approved welcome DM sent",
  failed: "Approved welcome DM failed — retry available",
};
const STATE_LABELS = {
  not_requested: "Not requested yet",
  outgoing: "Request sent — waiting for them to accept",
  incoming: "They already requested Shia",
  friends: "Already friends with Shia",
  do_not_request: "Declined/removed before — never re-request",
  blocked: "Blocked — cannot request",
  not_found: "Pulse account not found",
};

function el(tag, cls, text) {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
}

async function loadCandidates() {
  const r = await authedPost(SOCIAL_API, { action: "shia_friend_approved" });
  if (!r.ok || !Array.isArray(r.data?.candidates)) return null;
  return r.data.candidates;
}

function render(root, candidates, statusText) {
  root.replaceChildren();
  const card = el("div", "card shia-friend-card");
  card.append(
    el("h2", null, "Shia's approved friend requests"),
    el("p", null, "Founder only. Shia never sends random requests — only the exact people you approved. Sending opens no DM; they join only if they accept.")
  );
  const pending = candidates.filter((c) => c.state === "not_requested");
  const settled = candidates.filter((c) => c.state !== "not_requested");
  if (!candidates.length) {
    card.append(el("p", "shia-friend-status", "No approved candidates right now."));
  }
  for (const c of [...pending, ...settled]) {
    const row = el("div", "shia-friend-row");
    const who = el("div");
    who.append(
      el("div", "shia-friend-who", "@" + c.handle),
      el("div", "shia-friend-meta", "Lane: " + c.lane + " · " + c.reason)
    );
    if (c.welcomeState && c.welcomeState !== "none") {
      who.append(el("div", "shia-friend-meta", WELCOME_LABELS[c.welcomeState] || c.welcomeState));
    }
    row.append(who);
    if (c.state === "friends" && ["approved_not_sent", "failed"].includes(c.welcomeState)) {
      const btn = el("button", "shia-friend-send", "Send Shia's approved welcome to @" + c.handle);
      btn.type = "button";
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        btn.textContent = "Sending…";
        const sent = await authedPost(SOCIAL_API, {
          action: "shia_welcome_send",
          handle: c.handle,
        });
        const fresh = await loadCandidates();
        if (fresh) {
          const now = fresh.find((x) => x.handle === c.handle);
          render(root, fresh, sent.ok && now?.welcomeState === "sent"
            ? "Verified: Shia's approved welcome DM to @" + c.handle + " is sent."
            : "Welcome state for @" + c.handle + ": " + (WELCOME_LABELS[now?.welcomeState] || now?.welcomeState || "unknown") + ".");
        } else {
          render(root, candidates, "Could not verify with the server — nothing assumed. Reopen My Pulse to check.");
        }
      });
      row.append(btn);
    } else if (c.state === "not_requested") {
      const btn = el("button", "shia-friend-send", "Send Shia's request to @" + c.handle);
      btn.type = "button";
      btn.addEventListener("click", async () => {
        btn.disabled = true;
        btn.textContent = "Sending…";
        const sent = await authedPost(SOCIAL_API, {
          action: "shia_friend_request",
          handle: c.handle,
          lane: c.lane,
          reason: c.reason,
          approvalRef: c.approvalRef,
        });
        // Verify from the server, never from the click alone.
        const fresh = await loadCandidates();
        if (fresh) {
          const now = fresh.find((x) => x.handle === c.handle);
          render(root, fresh, sent.ok && now?.state === "outgoing"
            ? "Verified: Shia's request to @" + c.handle + " is pending. No DM opens unless they accept."
            : "Server state for @" + c.handle + ": " + (STATE_LABELS[now?.state] || now?.state || "unknown") + ".");
        } else {
          render(root, candidates, "Could not verify with the server — nothing assumed. Reopen My Pulse to check.");
        }
      });
      row.append(btn);
    } else {
      row.append(el("span", "shia-friend-state", STATE_LABELS[c.state] || c.state));
    }
    card.append(row);
  }
  if (statusText) {
    const status = el("p", "shia-friend-status", statusText);
    status.setAttribute("role", "status");
    card.append(status);
  }
  root.append(card);
}

async function mount() {
  const root = document.querySelector("#shiaFriendControl");
  if (!root || root.dataset.mounted) return;
  root.dataset.mounted = "1";
  const actor = await stageAccount().catch(() => null);
  if (!actor || !actor()) return; // signed out: control stays hidden
  const candidates = await loadCandidates();
  if (!candidates) return; // not Founder (or unreadable): stays hidden
  render(root, candidates, null);
  root.hidden = false;
  if (location.hash === "#shia-friends") {
    document.querySelector('[data-nav="nova"]')?.click();
    root.scrollIntoView({ block: "start" });
  }
}

mount().catch(() => { /* control stays hidden on any failure */ });
