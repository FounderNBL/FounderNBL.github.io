// Regression: My Pulse modules (status adapter + Shia friend control)
// each call stageAccount(). They must share ONE Clerk script + load(),
// and a session that restores a beat after load() must still be
// recognized — otherwise My Pulse shows "Join / Sign in" + "Not
// checked" while Home/Connect know the same signed-in Founder.
import assert from "node:assert/strict";

let loads = 0, scripts = 0;
const listeners = [];
globalThis.window = globalThis;
globalThis.location = { href: "https://newbeansland.org/pulse/my-pulse/", reload() {} };
const guest = { hidden: false };
const signIn = { href: "https://accounts.newbeansland.org/sign-in" };
globalThis.document = {
  body: { hidden: false },
  head: { append(s) { scripts += 1; setTimeout(() => { globalThis.Clerk = clerk; s.onload(); }, 5); } },
  querySelector: (q) => q === "#guest" ? guest : q === "#signIn" ? signIn : null,
  createElement: () => ({ dataset: {} }),
};
const clerk = {
  isSignedIn: false, session: null, user: null,
  async load() {
    loads += 1;
    setTimeout(() => {
      clerk.isSignedIn = true; clerk.session = {}; clerk.user = { id: "user_founder" };
      listeners.forEach((f) => f());
    }, 30);
  },
  addListener(f) { listeners.push(f); return () => {}; },
};

const { stageAccount } = await import("../pulse/stage-account.mjs");
const [a, b] = await Promise.all([stageAccount(), stageAccount()]);
assert.equal(scripts, 1, "exactly one Clerk script appended");
assert.equal(loads, 1, "exactly one clerk.load()");
assert.equal(a && a(), "user_founder");
assert.equal(b && b(), "user_founder");
assert.equal(guest.hidden, true, "guest panel hidden for signed-in Founder");
console.log("stage-account: PASS");
