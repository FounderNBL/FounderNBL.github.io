// Hide-on-report (Desk #170, Founder assignment Dec 26 15:26 ET; durable
// pairing with A.B.'s backend contract, Pulse #147).
// After the existing authenticated Stream report returns confirmed success,
// the exact reported Beat/comment is hidden immediately for that signed-in
// member, then persisted once through the existing authenticated nbl-social
// action `hide_reported_content`. On sign-in the complete owner set is
// hydrated page by page (`list_report_hides`) before feed/Saved/comments
// render. If persistence or hydration is unavailable, the hide stays
// honestly session-only and is never claimed saved. Nothing is deleted
// globally, hidden for another member, or sent to the author; the existing
// moderation queue is untouched and this preference is not a second report.
const KINDS = new Set(["post", "comment"]);
const ID = /^[A-Za-z0-9._:-]{1,160}$/;
// Matches the backend per-owner cap; no silent eviction — a full set
// refuses new local hides instead of dropping an older durable one.
export const HIDDEN_LIMIT = 5000;
export const HIDE_PAGE_LIMIT = 200;

export function createHiddenOnReport() {
  let owner = null;
  let generation = 0; // bumped on bind/clear so late responses are dropped
  const hidden = { post: new Set(), comment: new Set() };
  const clean = (v) => String(v || "").trim();

  function clear() {
    owner = null;
    generation++;
    hidden.post.clear();
    hidden.comment.clear();
  }
  // Bind to the signed-in member; any owner/session change clears first.
  function bind(nextOwner) {
    const id = clean(nextOwner);
    if (id !== owner) { clear(); owner = id || null; }
    return owner;
  }
  function isHidden(forOwner, kind, id) {
    return Boolean(owner) && clean(forOwner) === owner &&
      KINDS.has(kind) && hidden[kind].has(clean(id));
  }
  function hide(forOwner, kind, id) {
    const item = clean(id);
    if (!owner || clean(forOwner) !== owner || !KINDS.has(kind) || !ID.test(item)) return false;
    if (!hidden[kind].has(item) && hidden.post.size + hidden.comment.size >= HIDDEN_LIMIT) return false;
    hidden[kind].add(item);
    return true;
  }
  // Filter a (possibly delayed) fetch/render list for this owner only.
  function visibleRows(forOwner, kind, rows) {
    const list = Array.isArray(rows) ? rows : [];
    if (!owner || clean(forOwner) !== owner) return list.slice();
    return list.filter((row) => !isHidden(forOwner, kind, row?.id));
  }
  // Hydrate the complete durable set for this owner. Pages are collected
  // locally and merged only if the same owner/session is still current at
  // the end, so a late or wrong-account response can never leak in.
  // Returns {complete, count}; an incomplete/failed list is never claimed
  // to be all of the member's hides.
  async function hydrate({ forOwner, fetchPage }) {
    if (typeof fetchPage !== "function") throw new TypeError("fetchPage function required");
    if (!owner || clean(forOwner) !== owner) return { complete: false, count: 0 };
    const gen = generation, who = owner;
    const collected = { post: new Set(), comment: new Set() };
    let cursor = null;
    for (;;) {
      const page = await fetchPage(cursor, HIDE_PAGE_LIMIT);
      if (generation !== gen || owner !== who) return { complete: false, count: 0 };
      if (!page || page.ok !== true || !Array.isArray(page.hides) ||
          page.hides.length > HIDE_PAGE_LIMIT ||
          !(page.nextCursor === null || (typeof page.nextCursor === "string" && page.nextCursor)))
        return { complete: false, count: 0 };
      for (const row of page.hides) {
        if (!row || !KINDS.has(row.kind) || typeof row.id !== "string" || !ID.test(row.id))
          return { complete: false, count: 0 };
        collected[row.kind].add(row.id);
      }
      if (collected.post.size + collected.comment.size > HIDDEN_LIMIT)
        return { complete: false, count: 0 };
      if (page.nextCursor === null) break;
      if (page.nextCursor === cursor) return { complete: false, count: 0 };
      cursor = page.nextCursor;
    }
    if (generation !== gen || owner !== who) return { complete: false, count: 0 };
    let count = 0;
    for (const kind of KINDS) for (const id of collected[kind])
      if (hide(who, kind, id)) count++;
    return { complete: true, count };
  }
  // Hide only on confirmed report success. Rejection/uncertainty leaves
  // everything unchanged and rethrows so the UI reports failure honestly.
  // After the local hide, persist once (same still-current actor); a
  // persistence failure keeps the confirmed report separate and returns
  // persisted:false so the UI says the hide could not be saved.
  async function reportAndHide({ forOwner, kind, id, report, persist }) {
    if (typeof report !== "function") throw new TypeError("report function required");
    await report();
    const hiddenNow = hide(forOwner, kind, id);
    if (!hiddenNow || typeof persist !== "function")
      return { hidden: hiddenNow, persisted: false };
    try {
      const receipt = await persist();
      const saved = Boolean(receipt && receipt.ok === true &&
        receipt.hidden && receipt.hidden.kind === kind &&
        receipt.hidden.id === clean(id) &&
        owner && clean(forOwner) === owner);
      return { hidden: true, persisted: saved };
    } catch {
      return { hidden: true, persisted: false };
    }
  }
  return { bind, clear, hide, isHidden, visibleRows, hydrate, reportAndHide,
    get owner() { return owner; } };
}
