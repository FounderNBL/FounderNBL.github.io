// scripts/check-my-pulse-status.test.mjs
//
// SOURCE + UNIT contract test for My Pulse live connection-status reads
// (Founder rule 1, 2026-12-01).
//
// Run with:
//   node --test scripts/check-my-pulse-status.test.mjs
// (from the repo root, or from a staging dir that mirrors the repo layout.)
//
// A failing assertion means the implementation does not match the contract:
// fix the IMPLEMENTATION (or change the contract with Founder approval).
// NEVER delete or weaken an assertion to make the suite pass.
//
// This test proves NOTHING about live behaviour: it makes no network call
// and touches no dashboard. Real verification is opening My Pulse signed
// in after merge + deploy of nbl-my-pulse and watching each pill read live.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { mapPlatformStatus, checkAllStatuses, STATE_LABELS, PLATFORMS } from "../pulse/my-pulse-status.mjs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const statusSrc = read("../pulse/my-pulse-status.mjs");
const beansSrc = read("../pulse/my-pulse-beans.mjs");
const myPulseSrc = read("../pulse/my-pulse.mjs");
const html = read("../pulse/index.html");

test("status states are only checking / connected / not_connected / unknown", () => {
  assert.deepEqual(Object.keys(STATE_LABELS).sort(), ["checking", "connected", "not_connected", "unknown"]);
  assert.equal(PLATFORMS.length, 5);
  assert.deepEqual(PLATFORMS.map((p) => p.id), ["pulse", "instagram", "facebook", "tiktok", "gmail"]);
  // No frozen verdict wording anywhere in the labels.
  assert.doesNotMatch(JSON.stringify(STATE_LABELS), /Broken|Disconnected|Failed/i);
  assert.doesNotMatch(statusSrc, /Disconnected|Broken/);
});

test("mapPlatformStatus never turns a failed read into a verdict", () => {
  assert.equal(mapPlatformStatus("pulse", { ok: false, reason: "unavailable" }).state, "unknown");
  assert.equal(mapPlatformStatus("pulse", { ok: false, status: 500 }).state, "unknown");
  assert.equal(mapPlatformStatus("pulse", { ok: false, status: 403 }).state, "unknown");
  assert.equal(mapPlatformStatus("instagram", { ok: false, status: 403 }).state, "unknown");
  assert.match(mapPlatformStatus("instagram", { ok: false, status: 403 }).note, /Founder-only/);
  assert.equal(mapPlatformStatus("gmail", { ok: false, reason: "sign_in_required" }).state, "unknown");
  assert.match(mapPlatformStatus("gmail", { ok: false, reason: "sign_in_required" }).note, /Sign in/);
  assert.equal(mapPlatformStatus("pulse", { ok: true, connected: true }).state, "connected");
  assert.equal(mapPlatformStatus("pulse", { ok: true, connected: false }).state, "not_connected");
  assert.equal(mapPlatformStatus("pulse", { ok: true }).state, "unknown");
  assert.equal(mapPlatformStatus("tiktok", { ok: false, reason: "environment_not_configured" }).state, "unknown");
});

function fakePost(scenarios) {
  return async (url, body) => {
    const key = url.includes("nbl-social") ? "pulse"
      : url.includes("instagram") ? "instagram"
      : url.includes("meta-business") ? "facebook"
      : url.includes("tiktok") ? "tiktok-" + (body.mode || "")
      : url.includes("nbl-connect") ? "gmail" : "other";
    const hit = scenarios[key] ?? scenarios.default ?? { ok: true, data: {} };
    return typeof hit === "function" ? hit(url, body) : hit;
  };
}

const allConnected = {
  pulse: { ok: true, data: { me: { handle: "founder" } } },
  instagram: { ok: true, data: { ready: true, pageAccess: "verified", inboxRead: "verified", hasAccessibleConversations: true } },
  facebook: { ok: true, data: { connected: true, business_count: 1, page_count: 1, instagram_count: 1 } },
  "tiktok-sandbox": { ok: true, data: { connected: false } },
  "tiktok-production": { ok: true, data: { connected: true, label: "NBL TikTok" } },
  gmail: { ok: true, data: { connections: [{ provider: "gmail" }] } },
};

test("checkAllStatuses reads all five platforms live and maps them", async () => {
  const checked = await checkAllStatuses(fakePost(allConnected));
  assert.equal(checked.results.length, 5);
  assert.ok(checked.checkedAt);
  const byId = Object.fromEntries(checked.results.map((r) => [r.platform, r]));
  assert.equal(byId.pulse.state, "connected");
  assert.equal(byId.instagram.state, "connected");
  assert.equal(byId.facebook.state, "connected");
  assert.equal(byId.tiktok.state, "connected");
  assert.match(byId.tiktok.note, /NBL TikTok/);
  assert.equal(byId.gmail.state, "connected");
});

test("checkAllStatuses: a refused or failed probe is unknown, never a verdict", async () => {
  const checked = await checkAllStatuses(fakePost({
    ...allConnected,
    instagram: { ok: false, status: 403, reason: "founder_access_required" },
    facebook: { ok: false, reason: "unavailable" },
    gmail: { ok: true, data: { connections: [] } },
  }));
  const byId = Object.fromEntries(checked.results.map((r) => [r.platform, r]));
  assert.equal(byId.instagram.state, "unknown");
  assert.equal(byId.facebook.state, "unknown");
  // Gmail answered with no gmail grant: that IS a live not-connected.
  assert.equal(byId.gmail.state, "not_connected");
  assert.equal(byId.pulse.state, "connected");
});

test("checkAllStatuses: TikTok unconfigured in both modes is unknown", async () => {
  const checked = await checkAllStatuses(fakePost({
    ...allConnected,
    "tiktok-sandbox": { ok: false, reason: "environment_not_configured" },
    "tiktok-production": { ok: false, reason: "environment_not_configured" },
  }));
  assert.equal(checked.results.find((r) => r.platform === "tiktok").state, "unknown");
});

test("checkAllStatuses: signed-out is unknown everywhere, and one failure never blocks the rest", async () => {
  const checked = await checkAllStatuses(async () => ({ ok: false, reason: "sign_in_required" }));
  assert.ok(checked.results.every((r) => r.state === "unknown"));
  const mixed = await checkAllStatuses(fakePost({
    pulse: async () => { throw new Error("boom"); },
    instagram: { ok: true, data: { ready: true, pageAccess: "verified", inboxRead: "verified" } },
    facebook: { ok: true, data: { connected: false } },
    "tiktok-sandbox": { ok: false, reason: "unavailable" },
    "tiktok-production": { ok: false, reason: "unavailable" },
    gmail: { ok: true, data: { connections: [{ provider: "gmail" }] } },
  }));
  const byId = Object.fromEntries(mixed.results.map((r) => [r.platform, r]));
  assert.equal(byId.pulse.state, "unknown");
  assert.equal(byId.instagram.state, "connected");
  assert.equal(byId.facebook.state, "not_connected");
  assert.equal(byId.tiktok.state, "unknown");
  assert.equal(byId.gmail.state, "connected");
});

test("status module queries the real endpoints — and never the cosmetic health probe", () => {
  assert.match(statusSrc, /nbl-social/);
  assert.match(statusSrc, /action:\s*"me"/);
  assert.match(statusSrc, /nbl-instagram-connect\/inbox\/check/);
  assert.match(statusSrc, /action:\s*"check"/);
  assert.match(statusSrc, /nbl-meta-business/);
  assert.match(statusSrc, /action:\s*"status"/);
  assert.match(statusSrc, /nbl-tiktok-connect/);
  assert.match(statusSrc, /action:\s*"connection"/);
  assert.match(statusSrc, /mode:\s*"sandbox"/);
  assert.match(statusSrc, /mode:\s*"production"/);
  assert.match(statusSrc, /nbl-connect/);
  assert.match(statusSrc, /operation:\s*"status"/);
  assert.match(statusSrc, /provider\s*===\s*"gmail"/);
  assert.doesNotMatch(statusSrc, /["']health["']/); // no health-probe call anywhere in code (the header comment names it only to say it is NOT used)
  // Auth comes from the signed-in Clerk session the shell loaded; nothing
  // is minted here.
  assert.match(statusSrc, /window\.Clerk/);
  assert.match(statusSrc, /getToken\(\)/);
  // Comment lines name the forbidden thing to say it is NOT done; check code only.
  const statusCode = statusSrc.split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
  assert.doesNotMatch(statusCode, /createSession|mint|publishable-key/i);
});

test("My Pulse view has the five workspaces and the live-status host", () => {
  for (const tab of ["home", "inbox", "create", "beans", "profile"]) {
    assert.match(html, new RegExp(`data-my-pulse-tab="${tab}"`), `missing workspace tab ${tab}`);
    assert.match(html, new RegExp(`data-my-pulse-panel="${tab}"`), `missing workspace panel ${tab}`);
  }
  assert.match(html, /id="myPulseStatusList"/);
  assert.match(html, /id="myPulseBeansPermissions"/);
  assert.match(html, /id="myPulseBeansSummary"/);
  assert.match(html, /id="myPulseDrafts"/);
  assert.match(html, /id="myPulseDraftForm"/);
  assert.match(html, /My Pulse is private to your signed-in NBL account/);
  // No sample people or hardcoded personal information in the view.
  assert.doesNotMatch(html, /John Doe|Jane Smith|Sample User|Demo Resident/);
  // The global bottom bar is untouched: still Home/Watch/Create/Live/Messages.
  assert.match(html, /data-view="home"/);
  assert.match(html, /data-view="watch"/);
  assert.match(html, /data-view="live"/);
  assert.match(html, /data-view="messages"/);
  assert.match(html, /my-pulse\.mjs\?v=20261230-exact-review-v2/);
});

test("my-pulse.mjs keeps the existing behaviour and mounts the integration", () => {
  assert.match(myPulseSrc, /import \{ mountMyPulseStatus \} from "\.\/my-pulse-status\.mjs"/);
  assert.match(myPulseSrc, /import \{ mountMyPulseDrafts, parseMuseApprovalTarget \} from "\.\/my-pulse-beans\.mjs\?v=20261230-exact-review-v2"/);
  assert.match(myPulseSrc, /selectWorkspace/);
  assert.match(myPulseSrc, /pulse:view-change/);
  assert.match(myPulseSrc, /syncIdentity/);
  assert.match(myPulseSrc, /#identityHandle/);
  assert.match(myPulseSrc, /#identityAvatar/);
  // Existing actions still route to the real composer / Studios / inbox.
  assert.match(myPulseSrc, /openComposer/);
  assert.match(myPulseSrc, /openStudio/);
  assert.match(myPulseSrc, /openInbox/);
  assert.match(beansSrc, /postedVia = "browser"/);
  assert.match(beansSrc, /posted_via: postedVia/);
  assert.doesNotMatch(beansSrc, /posted_via: "server"/);
});
