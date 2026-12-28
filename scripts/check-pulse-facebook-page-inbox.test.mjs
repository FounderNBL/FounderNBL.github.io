import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {normalizeFacebookThreads, replyWindowState, facebookErrorText} from "../pulse/facebook-page-inbox.mjs";
const file = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const inbox = file("pulse/facebook-page-inbox.mjs");
const hub = file("pulse/unified-inbox.mjs");
const bootstrap = file("pulse/connect-bootstrap.mjs");
const status = file("pulse/my-pulse-status.mjs");
const page = file("pulse/connect/index.html");

test("Facebook thread summaries drop preview bodies and never label a peer", () => {
  const threads = normalizeFacebookThreads({threads: [
    {peerId: "12345678901", preview: "private page message", direction: "in", lastAt: "2026-12-28T20:00:00Z"},
    {peerId: "../bad", preview: "x", direction: "in", lastAt: "2026-12-28T20:00:00Z"},
    {peerId: "12345678902", preview: "y", direction: "out", lastAt: "not-a-time"}
  ]});
  assert.equal(threads.length, 2);
  assert.equal(threads[0].label, "Facebook Page visitor");
  assert.equal(threads[0].source, "Facebook Page");
  assert.equal(threads[1].updated, "");
  assert.doesNotMatch(JSON.stringify(threads), /private page message/);
});

test("Reply window fails closed on missing, malformed, future, and stale inbound times", () => {
  const now = Date.parse("2026-12-28T20:00:00Z");
  assert.equal(replyWindowState("2026-12-28T19:00:00Z", now).open, true);
  assert.equal(replyWindowState("2026-12-27T20:00:00Z", now).open, false);
  assert.equal(replyWindowState("2026-12-28T21:00:00Z", now).open, false);
  assert.equal(replyWindowState("garbage", now).open, false);
  assert.equal(replyWindowState("", now).open, false);
  assert.equal(replyWindowState(null, now).open, false);
});

test("Error copy is bounded to allowlisted backend reasons", () => {
  assert.match(facebookErrorText(new Error("founder_required")), /Founder-only/);
  assert.match(facebookErrorText(new Error("messaging_window_closed")), /24-hour/);
  assert.match(facebookErrorText(new Error("meta_send_unconfirmed")), /not retried/);
  assert.equal(facebookErrorText(new Error("raw provider payload {secret}")), "Facebook Page messages could not load.");
});

test("Reply needs explicit confirmation, one in-flight send, no auto-retry", () => {
  assert.match(inbox, /pulseFbReplyConfirm/);
  assert.match(inbox, /if \(sending \|\| !currentPeer\) return;/);
  assert.match(inbox, /confirmBox\.checked = false/);
  assert.match(inbox, /never auto-retry/);
  assert.match(page, /Send this exact reply to this Facebook Page conversation/);
  assert.doesNotMatch(inbox, /localStorage|sessionStorage|innerHTML|console\.|access_token|client_secret|graph\.facebook\.com/);
});

test("Connect wires the panel Founder-only through the existing backend", () => {
  for (const id of ["pulseFacebookInbox", "pulseFbConversations", "pulseFbThread", "pulseFbReplyForm", "pulseFbWindowBar"])
    assert.ok(page.includes('id="' + id + '"'), id);
  assert.match(status, /FACEBOOK_PAGE_API = FUNCTIONS_BASE \+ "\/nbl-meta-page-inbox"/);
  assert.match(status, /export async function authedGet/);
  assert.match(bootstrap, /if \(igEligible\) mountInstagramInbox\(instagram\);/);
  assert.match(bootstrap, /if \(founder\) mountFacebookPageInbox\(facebook\);/);
  assert.match(bootstrap, /facebook: founder \? facebook : null, founder: igEligible, facebookFounder: founder/);
  assert.match(hub, /facebook\("\?action=threads"\)/);
  assert.match(hub, /showPulseFacebookThread\(entry\.id\)/);
  // Non-founder / no-panel shells keep the honest unavailable note.
  assert.match(hub, /Facebook messages unavailable/);
  const pin = bootstrap.match(/facebook-page-inbox\.mjs\?v=([A-Za-z0-9_-]+)/);
  const hubPin = hub.match(/facebook-page-inbox\.mjs\?v=([A-Za-z0-9_-]+)/);
  assert.ok(pin && hubPin);
  assert.equal(pin[1], hubPin[1], "Mounted inbox and unified opener must be the same module instance");
});

test("IG reviewer eligibility cannot unlock the Founder-only Facebook panel", () => {
  // Main passes IG eligibility as `founder` to the unified hub; Facebook
  // must gate on its own Founder-only flag, never on IG eligibility.
  assert.match(hub, /facebookFounder = false/);
  assert.match(hub, /const fbAllowed = facebookFounder && facebook && fb;/);
  assert.doesNotMatch(hub, /founder && facebook/);
  assert.match(hub, /if \(fbAllowed\) \{ fbIndex = requested\.length; requested\.push\(facebook\("\?action=threads"\)\); \}/);
  assert.match(bootstrap, /instagram-inbox\.mjs\?v=20261228-reviewer-connect/);
});
