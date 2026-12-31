// My Pulse > Inbox > Gmail — "Check now" highlights (Nova, Dec 29, 2026).
//
// Reuse, do not duplicate: this calls the SAME resident-consented
// nbl-connect operations the existing Pulse Connect Gmail preview already
// uses — {operation:"status"}, {operation:"gmail_search"}, then status re-check — through
// the shared authedPost helper from my-pulse-status.mjs. No new OAuth
// client, no new or expanded scopes, no new key. The resident connects /
// revokes Gmail only in NBL Account (account.html); this file can never
// begin, disconnect, send, reply, delete, or read a full message.
//
// Boundaries (Desk #170, 8184991297 / 8185498528):
// - Click-only: nothing is fetched on page open and there is no
//   background fetching, polling, or digest worker here.
// - Previews only: gmail_search returns subject/from/date/snippet. Every
//   item is labelled a preview, never presented as the full email, and
//   links back to the original in Gmail when the message id is safe.
// - No model processing in this increment: highlights are a local,
//   deterministic keyword sort of the preview text. Nothing is sent to a
//   model, stored, logged, or written to NBL memory. A future Nova
//   summarisation step needs its own separate resident consent first.
// - Email content is untrusted: it is only ever rendered with
//   textContent, URLs are never taken from the mail, and instructions
//   inside a message are never followed — they can at most match a
//   keyword, like any other preview text.
// - Account isolation: shared stage account boot, synchronous auth change
//   invalidation and per-check generation and connection confirmation.
// - Counts are honest: we report how many previews were returned and
//   sorted. The mailbox total is unknown and is never invented.
//
// Side-effect free at import time (except the guarded auto-mount at the
// bottom, which only wires a button) so node --test can import the pure
// classifier and the injected-post checker without a DOM.

import { authedPost, NBL_CONNECT_API } from "./my-pulse-status.mjs";
import { stageAccount } from "./stage-account.mjs?v=20261227-account-retry-v2";

export const GMAIL_CHECK_QUERY = "in:inbox newer_than:14d";
// Existing nbl-connect returns at most eight Gmail metadata previews.
export const GMAIL_CHECK_MAX = 8;

const clean = (value, max) =>
  String(value ?? "")
    .replace(/[\u0000-\u001f\u007f]/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .slice(0, max);

// Only a plain Gmail message id may become a link, and the link is
// always built here — never copied out of the message itself.
export function gmailOriginalUrl(id, accountLabel) {
  const safe = String(id ?? "");
  const account = String(accountLabel ?? "");
  // Use the authorized connected Gmail address rather than the browser's
  // unrelated default Google account. Never source targets from mail text.
  if (!/^[A-Za-z0-9_-]{8,120}$/.test(safe) ||
      !/^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(account) ||
      account.length > 240) return null;
  return "https://mail.google.com/mail/u/" + encodeURIComponent(account) + "/#inbox/" + safe;
}

const ACTION = [
  "action required", "action needed", "deadline", "due date", "due by",
  "expires", "expiring", "overdue", "past due", "payment failed",
  "payment declined", "verify your", "confirm your", "approval needed",
  "approve", "signature", "sign the", "respond by", "reply by",
  "appointment", "scheduled for", "cancellation", "cancelled", "canceled",
  "security alert", "suspicious", "account locked", "balance is",
  "below $0", "insufficient funds",
];
const OPPORTUNITY = [
  "grant", "partnership", "partner with", "sponsorship", "sponsor",
  "customer", "client", "lead", "inquiry", "enquiry", "proposal",
  "opportunity", "invitation", "you're invited", "you are invited",
  "apply by", "applications open", "collaboration", "collaborate",
  "booking request", "order placed", "new order", "quote request",
];
const OFFICIAL = [
  ".gov", "government", "court", "tax", "irs", "school district",
  "university", "college", "hospital", "clinic", "bank", "credit union",
  "insurance", "policy", "permit", "license", "official notice",
];
const ROUTINE = [
  "% off", "sale ends", "shop now", "unsubscribe", "newsletter",
  "digest", "weekly update", "daily update", "promotion", "promo code",
  "coupon", "deal of", "limited time offer", "free trial", "webinar",
  "your receipt", "order confirmation", "shipping update",
  "delivery update", "notification", "reminder: your",
];

function matches(haystack, phrases) {
  return phrases.filter((phrase) => haystack.includes(phrase));
}

// Sort one preview. Order matters: an ad that says "grant sale" is
// still an ad, so routine/promotional signals win unless the preview
// also carries a real action signal (a failed payment inside a digest
// must not be buried). Official senders are highlighted even when the
// wording is plain.
export function classifyGmailPreview(mail = {}, accountLabel) {
  const subject = clean(mail.subject, 200) || "(No subject)";
  const from = clean(mail.from, 160);
  const date = clean(mail.date, 80);
  const snippet = clean(mail.snippet, 360);
  const haystack = (subject + " " + from + " " + snippet).toLowerCase();
  const action = matches(haystack, ACTION);
  const opportunity = matches(haystack, OPPORTUNITY);
  const official = matches(haystack, OFFICIAL);
  const routine = matches(haystack, ROUTINE);
  let category = "other";
  let why = "Recent mail with no action, opportunity, or official signal in its preview.";
  if (action.length) {
    category = "action";
    why = "Looks like it needs you: preview mentions " + action.slice(0, 3).join(", ") + ".";
  } else if (routine.length && !official.length) {
    category = "routine";
    why = "Looks routine or promotional: preview mentions " + routine.slice(0, 3).join(", ") + ".";
  } else if (opportunity.length) {
    category = "opportunity";
    why = "Possible business opportunity: preview mentions " + opportunity.slice(0, 3).join(", ") + ".";
  } else if (official.length) {
    category = "official";
    why = "Looks official: preview mentions " + official.slice(0, 3).join(", ") + ".";
  } else if (routine.length) {
    category = "routine";
    why = "Looks routine or promotional: preview mentions " + routine.slice(0, 3).join(", ") + ".";
  }
  return {
    id: clean(mail.id, 128) || null,
    subject,
    from,
    date,
    snippet,
    unread: mail.unread === true,
    category,
    why,
    // A snippet is a preview, not the email. Say so on every item.
    kind: "preview",
    source: "Gmail preview from your connected account",
    url: gmailOriginalUrl(mail.id, accountLabel),
  };
}

const CATEGORY_ORDER = { action: 0, opportunity: 1, official: 2, other: 3, routine: 4 };

// Deduplicate repeated digests/notifications (same message id, or absent ids with the
// same sender + subject), cap the work, and split highlights from
// routine mail. Input order (newest first from Gmail) is kept inside
// each category.
export function summarizeGmailPreviews(messages, accountLabel) {
  const list = Array.isArray(messages) ? messages : [];
  const seen = new Set();
  const items = [];
  let duplicatesRemoved = 0;
  for (const mail of list) {
    if (items.length >= GMAIL_CHECK_MAX) break;
    const item = classifyGmailPreview(mail && typeof mail === "object" ? mail : {}, accountLabel);
    const key = item.id
      ? "id:" + item.id
      : "from-subject:" + item.from.toLowerCase() + "|" + item.subject.toLowerCase();
    if (seen.has(key)) {
      duplicatesRemoved += 1;
      continue;
    }
    seen.add(key);
    items.push(item);
  }
  const highlights = items
    .filter((item) => item.category !== "routine")
    .sort((a, b) => CATEGORY_ORDER[a.category] - CATEGORY_ORDER[b.category]);
  const routine = items.filter((item) => item.category === "routine");
  return {
    highlights,
    routine,
    counts: {
      returned: list.length,
      shown: items.length,
      highlights: highlights.length,
      routine: routine.length,
      duplicatesRemoved,
      unread: items.filter((item) => item.unread).length,
      // The mailbox total is not returned by gmail_search. Unknown,
      // never estimated.
      mailboxTotal: null,
    },
  };
}

// One resident-tapped check. `post(url, body)` and `getUserId()` are
// injected so tests can drive every state without a network or a DOM.
// States: sign_in_required / unconnected / empty / ready / failed /
// account_changed. A failed read is "failed" (unknown), never rendered
// as "no mail" or "not connected".
function readGmailConnection(outcome) {
  if (outcome?.ok !== true || outcome.data?.ok !== true ||
      !Array.isArray(outcome.data.connections) || !Array.isArray(outcome.data.providers)) return {state:"failed"};
  const provider = outcome.data.providers.find(p => p?.id === "gmail");
  if (provider?.configured !== true || provider?.writes !== false) return {state:"failed"};
  const grant = outcome.data.connections.find(c => c?.provider === "gmail");
  if (!grant) return {state:"unconnected"};
  if (grant.permissions?.gmail !== "read_only" ||
      typeof grant.label !== "string" || !grant.label ||
      typeof grant.connectedAt !== "string" || !grant.connectedAt) return {state:"failed"};
  return {state:"connected", label:grant.label, connectedAt:grant.connectedAt};
}

export async function checkMyPulseGmail({ post = authedPost, getUserId, isCurrent = () => true } = {}) {
  const readUserId = () => {
    try { return typeof getUserId === "function" ? getUserId() : null; }
    catch { return null; }
  };
  const userId = readUserId();
  if (!userId) return {state:"sign_in_required"};
  const stale = () => !isCurrent() || readUserId() !== userId;
  const changed = () => ({state:"account_changed"});
  const failed = (status) => ({
    state: status?.reason === "sign_in_required" || status?.status === 401 ? "sign_in_required" : "failed",
  });
  if (stale()) return changed();
  const status = await post(NBL_CONNECT_API, {operation:"status"}, () => !stale());
  if (stale()) return changed();
  if (status?.ok !== true) return failed(status);
  const connection = readGmailConnection(status);
  if (connection.state !== "connected") return connection;

  const search = await post(NBL_CONNECT_API, {operation:"gmail_search", query:GMAIL_CHECK_QUERY}, () => !stale());
  if (stale()) return changed();
  if (search?.ok !== true) return failed(search);
  const data = search.data;
  if (data?.ok !== true || data.provider !== "gmail" || data.readOnly !== true ||
      !Array.isArray(data.messages) || data.messages.length > GMAIL_CHECK_MAX ||
      data.resultCount !== data.messages.length ||
      data.messages.some(m => !m || typeof m !== "object" || !/^[A-Za-z0-9_-]{8,120}$/.test(String(m.id ?? "")))) {
    return {state:"failed"};
  }
  // The same owner may have reconnected or revoked Gmail in another tab.
  // Verify the current connection receipt before exposing preview data.
  const finalStatus = await post(NBL_CONNECT_API, {operation:"status"}, () => !stale());
  if (stale()) return changed();
  if (finalStatus?.ok !== true) return failed(finalStatus);
  const current = readGmailConnection(finalStatus);
  if (current.state === "failed") return {state:"failed"};
  if (current.state !== "connected" || current.label !== connection.label ||
      current.connectedAt !== connection.connectedAt) return {state:"connection_changed"};
  const messages = data.messages;
  if (!messages.length) return {state:"empty", ...summarizeGmailPreviews([])};
  return {state:"ready", ...summarizeGmailPreviews(messages, current.label)};
}

const STATE_TEXT = {
  sign_in_required: "Sign in to your NBL account to check your Gmail.",
  unconnected:
    "Gmail is not connected yet. Connect it once in NBL Account, then tap Check now. Only you can connect or disconnect it.",
  empty: "Checked just now: no recent inbox previews came back. Nothing was changed.",
  failed:
    "Gmail could not be checked just now, so nothing is assumed. Try Check now again in a moment.",
  account_changed: "Your NBL account changed, so those results were cleared.",
  connection_changed: "Your Gmail connection changed during this check. Results were cleared; tap Check now to retry.",
};

function el(tag, className, text) {
  const out = document.createElement(tag);
  if (className) out.className = className;
  if (text !== undefined) out.textContent = String(text);
  return out;
}

function renderItem(item) {
  const article = el("article", "card pad");
  const title = el(
    "strong",
    "",
    (item.unread ? "Unread · " : "") + item.subject
  );
  const meta = el(
    "p",
    "hint",
    [item.from, item.date, item.kind === "preview" ? "Preview only" : ""]
      .filter(Boolean)
      .join(" · ")
  );
  const why = el("p", "hint", item.why);
  const snippet = el("p", "", item.snippet);
  article.append(title, meta, why, snippet);
  if (item.url) {
    const link = el("a", "stage-link", "Open the original in Gmail");
    link.href = item.url;
    link.target = "_blank";
    link.rel = "noopener noreferrer";
    article.append(link);
  }
  return article;
}

// Wire the Check now button. Rendering is textContent-only; results
// live in the page until the next tap or an account change clears
// them. Nothing here runs on a timer.
export function mountMyPulseGmailChecker({ root, post, getUserId, subscribeAccount, bootAccount = stageAccount } = {}) {
  const host =
    root ||
    (typeof document !== "undefined"
      ? document.querySelector("#myPulseGmailChecker")
      : null);
  if (!host) return { check: async () => null };
  const button = host.querySelector("[data-my-pulse-gmail-check]");
  const status = host.querySelector("[data-my-pulse-gmail-status]");
  const results = host.querySelector("[data-my-pulse-gmail-results]");
  if (!button || !status || !results) return { check: async () => null };
  let reader = getUserId || (() => null);
  let subscribed = false;
  let initialUser = null;
  let run = 0;
  const clear = () => {
    run++;
    results.replaceChildren();
    button.disabled = false;
    status.textContent = STATE_TEXT.account_changed;
  };
  const bind = () => {
    if (subscribed) return;
    subscribed = true;
    initialUser = reader();
    const subscribe = subscribeAccount || ((listener) => window.Clerk?.addListener?.(listener));
    subscribe(() => {
      const current = reader();
      if (current !== initialUser) {
        initialUser = current;
        clear();
      }
    });
  };
  if (getUserId) bind();
  if (typeof window !== "undefined") window.addEventListener("pagehide", clear);
  async function check() {
    const mine = ++run;
    button.disabled = true;
    results.replaceChildren();
    status.textContent = "Checking your connected Gmail…";
    let outcome;
    try {
      if (!getUserId) {
        // Reuse the shell's account boot. No Gmail request until this click.
        const actor = await bootAccount();
        if (mine !== run) return null;
        reader = actor || (() => null);
        bind();
      }
      outcome = await checkMyPulseGmail({post, getUserId:reader, isCurrent:() => mine === run});
    } catch {
      outcome = {state:"failed"};
    }
    if (mine !== run) return null;
    button.disabled = false;
    if (outcome.state !== "ready") {
      status.textContent = STATE_TEXT[outcome.state] || STATE_TEXT.failed;
      return outcome;
    }
    if (!reader() || mine !== run) {
      clear();
      return null;
    }
    const { counts } = outcome;
    status.textContent =
      "Checked just now: " + counts.shown + " recent preview" +
      (counts.shown === 1 ? "" : "s") + " sorted — " + counts.highlights +
      " worth a look, " + counts.routine + " routine" +
      (counts.duplicatesRemoved
        ? ", " + counts.duplicatesRemoved + " repeat" +
          (counts.duplicatesRemoved === 1 ? "" : "s") + " folded in"
        : "") +
      ". Previews only; no mail was changed, sent, or saved.";
    if (outcome.highlights.length) {
      results.append(el("h3", "", "Worth a look"));
      for (const item of outcome.highlights) results.append(renderItem(item));
    }
    if (outcome.routine.length) {
      results.append(el("h3", "", "Routine and promotions"));
      for (const item of outcome.routine) results.append(renderItem(item));
    }
    return outcome;
  }
  button.addEventListener("click", () => void check());
  return { check, clear };
}

if (typeof document !== "undefined") {
  mountMyPulseGmailChecker();
}
