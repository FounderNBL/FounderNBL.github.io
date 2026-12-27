// My Pulse account boot regression: simulated Clerk only; no network.
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

let loads = 0, scripts = 0, reloads = 0;
let listeners = new Set();
const guest = { hidden: false };
const signIn = { href: "https://accounts.newbeansland.org/sign-in" };
const checked = { textContent: "" };
const slot = { textContent: "Not checked", classList: { replace() {} } };
const clicks = [];
const button = { hidden: false, addEventListener(event, fn) { assert.equal(event, "click"); clicks.push(fn); } };
globalThis.window = globalThis;
globalThis.location = { href: "https://newbeansland.org/pulse/my-pulse/", reload() { reloads++; } };
globalThis.document = {
  body: { hidden: false },
  head: { append(s) { scripts++; setTimeout(() => { globalThis.Clerk = clerk; s.onload(); }, 5); } },
  querySelector(q) { return q === "#guest" ? guest : q === "#signIn" ? signIn : q === "#checkedAt" ? checked : null; },
  querySelectorAll(q) { return q === "[data-recheck]" ? [button] : q === "[data-platform]" ? [slot] : []; },
  createElement: () => ({ dataset: {} }),
};
let fail = true;
const clerk = {
  isSignedIn: false, session: null, user: null,
  async load() {
    loads++;
    if (fail) throw new Error("Temporary Clerk outage");
    setTimeout(() => {
      clerk.isSignedIn = true; clerk.session = {}; clerk.user = { id: "user_founder" };
      for (const f of listeners) f();
    }, 30);
  },
  addListener(f) { listeners.add(f); return () => listeners.delete(f); }
};
// Adapter and Shia must import the exact same versioned module URL.
const adapter = await readFile(new URL("../pulse/my-pulse-status-adapter.mjs", import.meta.url), "utf8");
const shia = await readFile(new URL("../pulse/shia-friend-control.mjs", import.meta.url), "utf8");
const html = await readFile(new URL("../pulse/my-pulse/index.html", import.meta.url), "utf8");
for (const consumer of [adapter, shia]) assert.ok(consumer.includes("./stage-account.mjs?v=20261227-account-retry-v2"));
for (const entry of ["my-pulse-status-adapter.mjs", "shia-friend-control.mjs"]) assert.ok(html.includes(entry + "?v=20261227-account-retry-v2"));

// Transient account boot failure: honest Unknown state and real Retry.
await import("../pulse/my-pulse-status-adapter.mjs");
for (let n = 0; n < 100 && !checked.textContent; n++) await new Promise(resolve => setTimeout(resolve, 5));
assert.equal(slot.textContent, "Unknown — check again");
assert.match(checked.textContent, /Re-check to retry/);
assert.equal(button.hidden, false);
assert.equal(clicks.length, 1);
clicks[0]();
assert.equal(reloads, 1, "retry reloads all shared-boot consumers");

fail = false;
const { stageAccount } = await import("../pulse/stage-account.mjs?v=20261227-account-retry-v2");
const [a, b] = await Promise.all([stageAccount(), stageAccount()]);
assert.equal(scripts, 1, "exactly one Clerk script appended");
assert.equal(loads, 2, "failed boot retry shares exactly one new load()");
assert.equal(a(), "user_founder");
assert.equal(b(), "user_founder");
assert.equal(guest.hidden, true);
assert.equal(listeners.size, 1, "temporary restore listener is cleaned up");
clerk.user = { id: "user_other" };
for (const f of listeners) f();
assert.equal(a(), null, "previous actor is invalidated");
assert.equal(document.body.hidden, true);
assert.equal(reloads, 2, "account identity transition reloads the page");
for (const f of listeners) f();
assert.equal(reloads, 2, "duplicate events cannot trigger repeated reload");

 // A genuine guest times out; the temporary listener must not leak.
listeners = new Set();
clerk.isSignedIn = false; clerk.session = null; clerk.user = null;
clerk.load = async () => {};
document.body.hidden = false;
const guestBoot = await import("../pulse/stage-account.mjs?test=guest-timeout");
assert.equal(await guestBoot.stageAccount(), null);
assert.equal(guest.hidden, false);
assert.equal(listeners.size, 1, "guest timeout cleans up temporary listener");
clerk.isSignedIn = true; clerk.session = {}; clerk.user = { id: "user_founder" };
for (const f of listeners) f();
assert.equal(reloads, 3, "late sign-in reloads the guest page");

// Clerk can synchronously emit a just-restored session on subscription.
listeners = new Set();
clerk.isSignedIn = false; clerk.session = null; clerk.user = null;
document.body.hidden = false;
clerk.addListener = f => {
  listeners.add(f);
  clerk.isSignedIn = true; clerk.session = {}; clerk.user = { id: "user_founder" };
  f();
  return () => listeners.delete(f);
};
const synchronousBoot = await import("../pulse/stage-account.mjs?test=synchronous-restore");
const restored = await synchronousBoot.stageAccount();
assert.equal(restored(), "user_founder");
assert.equal(listeners.size, 1, "synchronous restore does not leak its listener");
console.log("stage-account: PASS");
