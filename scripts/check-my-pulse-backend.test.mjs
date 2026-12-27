// scripts/check-my-pulse-backend.test.mjs
//
// SOURCE + UNIT contract test for the My Pulse backend: real Beans
// permissions + resident-owned drafts (Founder rules 2 and 3, 2026-12-01).
//
// Run with:
//   node --test scripts/check-my-pulse-backend.test.mjs
// (from the repo root, or from a staging dir that mirrors the repo layout.)
//
// A failing assertion means the implementation does not match the contract:
// fix the IMPLEMENTATION (or change the contract with Founder approval).
// NEVER delete or weaken an assertion to make the suite pass.
//
// This test proves NOTHING about live behaviour: it makes no network call,
// runs no migration, and touches no dashboard. Real verification is the
// migration + deploy (Supabase token outstanding since 2026-11-21) and a
// signed-in round-trip: toggle a switch, reload, see it persist; save a
// draft, reload, see it listed — for the resident's own rows only.

import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { validatePermissionSet, validateDraft, permissionSummary } from "../pulse/my-pulse-beans.mjs";

const read = (p) => readFileSync(new URL(p, import.meta.url), "utf8");
const fnSrc = read("../server/supabase/functions/nbl-my-pulse/index.ts");
const beansSrc = read("../pulse/my-pulse-beans.mjs");

test("permission validation: one account, one capability, real booleans", () => {
  assert.deepEqual(validatePermissionSet({ provider: "instagram", accountRef: "Instagram", capability: "draft_replies", allowed: true }), { ok: true });
  assert.equal(validatePermissionSet({ provider: "mars", accountRef: "Instagram", capability: "draft_replies", allowed: true }).ok, false);
  assert.equal(validatePermissionSet({ provider: "instagram", accountRef: "", capability: "draft_replies", allowed: true }).ok, false);
  assert.equal(validatePermissionSet({ provider: "instagram", accountRef: "Instagram", capability: "teleport", allowed: true }).ok, false);
  assert.equal(validatePermissionSet({ provider: "instagram", accountRef: "Instagram", capability: "draft_replies", allowed: "yes" }).ok, false);
});

test("permission validation: background monitoring can never be switched on", () => {
  const result = validatePermissionSet({ provider: "pulse", accountRef: "Pulse", capability: "background_check", allowed: true });
  assert.equal(result.ok, false);
  assert.equal(result.reason, "background_not_available");
  assert.deepEqual(validatePermissionSet({ provider: "pulse", accountRef: "Pulse", capability: "background_check", allowed: false }), { ok: true });
});

test("draft validation: Beat-length body, https images only, posted never settable here", () => {
  assert.deepEqual(validateDraft({ title: "Studio", body: "Hello Pulse", kind: "beat", status: "draft" }), { ok: true });
  assert.equal(validateDraft({ title: "x", body: " ", kind: "beat" }).ok, false);
  assert.equal(validateDraft({ title: "x", body: "a".repeat(1501), kind: "beat" }).ok, false);
  assert.equal(validateDraft({ title: "x", body: "a".repeat(1500), kind: "beat" }).ok, true);
  assert.equal(validateDraft({ title: "x", body: "hi", kind: "carrier-pigeon" }).ok, false);
  assert.equal(validateDraft({ title: "x", body: "hi", kind: "beat", imageUrl: "http://example.com/a.jpg" }).ok, false);
  assert.equal(validateDraft({ title: "x", body: "hi", kind: "beat", imageUrl: "https://example.com/a.jpg", imageSource: "provided" }).ok, true);
  assert.equal(validateDraft({ title: "x", body: "hi", kind: "beat", status: "posted" }).ok, false);
  assert.equal(validateDraft({ title: "x", body: "hi", kind: "beat", status: "approved" }).ok, true);
});

test("permission summary never claims background monitoring", () => {
  const empty = permissionSummary([]);
  assert.match(empty, /only when you open My Pulse or the inbox/);
  assert.match(empty, /no background monitoring/i);
  assert.match(empty, /never publishes without your approval/);
  assert.match(empty, /never spends anything/);
  const some = permissionSummary([
    { provider: "instagram", capability: "read_messages", allowed: true },
    { provider: "instagram", capability: "draft_replies", allowed: true },
    { provider: "pulse", capability: "publish", allowed: false },
    { provider: "pulse", capability: "spend", allowed: false },
  ]);
  assert.match(some, /Beans can read messages from Instagram/);
  assert.match(some, /drafts only, nothing is sent without your approval/);
  assert.match(some, /no background monitoring/i);
  assert.doesNotMatch(some, /monitors your messages|watches your inbox|checks in the background/);
});

test("nbl-my-pulse function: Clerk JWT, service-role, all six actions", () => {
  assert.match(fnSrc, /createRemoteJWKSet/);
  assert.match(fnSrc, /jwtVerify/);
  assert.match(fnSrc, /SUPABASE_SERVICE_ROLE_KEY/);
  for (const action of ["permissions_get", "permissions_set", "drafts_list", "drafts_save", "drafts_delete", "drafts_mark_posted"]) {
    assert.match(fnSrc, new RegExp(`"${action}"`), `missing action ${action}`);
  }
  // Every read/write is scoped to the JWT user id.
  assert.match(fnSrc, /\.eq\("clerk_user_id", userId\)/);
  // Background monitoring is refused server-side too.
  assert.match(fnSrc, /background_not_available/);
  // A resident confirmation cannot set a delegated provider receipt.
  assert.match(fnSrc, /server_publish_unavailable/);
  assert.match(fnSrc, /postedVia !== "browser" && postedVia !== "workflow"/);
  assert.match(fnSrc, /PR #12/);
  assert.match(fnSrc, /draft_not_approved/);
  assert.match(fnSrc, /is\("muse_revision", null\)/);
  // Drafts are capped at the Beat length and "posted" is never settable via save.
  assert.match(fnSrc, /draftBody\.length > 1500/);
  assert.match(fnSrc, /DRAFT_SAVE_STATUSES/);
  // No session minting, no token handling, no message-body logging.
  // Comment lines name the forbidden thing to say it is NOT done; check code only.
  const fnCode = fnSrc.split("\n").filter((l) => !l.trim().startsWith("//")).join("\n");
  assert.doesNotMatch(fnCode, /createSession|getToken|mint/i);
  assert.doesNotMatch(fnSrc, /console\.(log|warn|error)\([^)]*(body|token|secret)/i);
  // Same CORS allowlist as nbl-meta-business.
  assert.match(fnSrc, /"https:\/\/newbeansland\.org"/);
  assert.match(fnSrc, /"https:\/\/foundernbl\.github\.io"/);
});

test("migration lives in Pulse (Pulse-owned tables); website holds only the function copy", () => {
  // The 20261201_nbl_my_pulse.sql migration applies the two tables in the
  // Pulse repo, where Pulse-owned tables live (same split as
  // nbl-meta-business). This website copy of nbl-my-pulse must stay
  // byte-identical to the Pulse copy; the parity process owns the sync.
  assert.match(fnSrc, /permissions_get/);
  assert.match(fnSrc, /drafts_mark_posted/);
  assert.match(fnSrc, /postedVia !== "browser" && postedVia !== "workflow"/);
});

test("frontend review does not call the agent publish action or impersonate a receipt", () => {
  assert.doesNotMatch(beansSrc, /posted_via: "server"/);
  assert.doesNotMatch(beansSrc, /api\("muse_publish"/);
  assert.match(beansSrc, /Yes, post it/);
  assert.match(beansSrc, /Make changes/);
  assert.match(beansSrc, /api\("muse_chat_approval_decide"/);
  assert.match(beansSrc, /button\("Check status".*api\("muse_check_status"/);
  assert.doesNotMatch(beansSrc, /button\("Check status".*api\("muse_publish_now"/);
  assert.doesNotMatch(beansSrc, /api\("muse_publish_chat_approved"/);
  assert.match(beansSrc, /muse_receipt/);
  assert.match(beansSrc, /no background monitoring/);
});
