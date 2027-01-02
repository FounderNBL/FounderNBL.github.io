// The account page (/account.html) is a signed-in, private surface: it
// shows a member's own account, Beans history, usage and account data,
// and it hosts the hidden Founder-only Nova text pilot
// (?nova_pilot=1). But its head declared no robots directive and no
// canonical, so the private page was indexable by default -- unlike My
// Pulse (noindex), Nova Moment and Bring It To Life (noindex), which
// already keep their gated Nova surfaces out of search indexes.
// Audited 2027-01-02 (Nova Desk shift, Nova rotation). This pins the
// private-page head (noindex,nofollow + canonical on the live route)
// and the honest pilot copy: Founder-only, text only, one synthetic
// test, no private or child information, send disabled until mounted.
// A later edit must not quietly re-index this page or open the pilot
// while keeping the private head. Nova dispatch stays OFF; nothing
// here publishes, charges or activates anything.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "account.html"), "utf8");
const head = html.split(/<\/head>/i)[0];
const route = "https://newbeansland.org/account.html";

test("account page declares a private, non-indexed head on its live route", () => {
  assert.ok(head.includes('<meta name="robots" content="noindex,nofollow">'));
  assert.ok(head.includes(`<link rel="canonical" href="${route}">`));
  assert.ok(head.includes('<meta name="theme-color" content="#07131f">'));
  assert.equal((head.match(/name="robots"/g) || []).length, 1);
  assert.equal((head.match(/rel="canonical"/g) || []).length, 1);
  assert.ok(!head.includes('property="og:'));
  assert.ok(!head.includes('name="twitter:'));
});

test("Nova pilot on the account page stays private and honest", () => {
  assert.match(html, /id="novaFounderPilot" aria-label="Private Nova text pilot"/);
  assert.match(html, /Founder-only, text only\./);
  assert.match(html, /One synthetic test; no private or child information\./);
  assert.match(html, /id="novaPilotSend" type="button" disabled/);
});
