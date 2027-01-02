// The Pulse posting tool (/pulse/publish.html) posts to a member's own
// connected Facebook/Instagram/TikTok/X accounts and only on their exact
// tap per network. But its head declared no robots directive and no
// canonical, so the posting tool was indexable by default -- unlike its
// sibling TikTok connection page (/pulse/tiktok-callback.html, noindex)
// and the private account page (/account.html, noindex,nofollow).
// Audited 2027-01-02 (Nova Desk shift, Pulse rotation). This pins the
// private-tool head (noindex,nofollow + canonical on the live route, no
// share card on purpose) and the honest exact-tap copy: nothing posts
// without the member's exact tap, each network confirms its own result,
// no automatic posting. A later edit must not quietly re-index this
// page or weaken the exact-tap gate while keeping the private head.
// Nothing here publishes, charges or activates anything.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "pulse", "publish.html"), "utf8");
const head = html.split(/<\/head>/i)[0];
const route = "https://newbeansland.org/pulse/publish.html";

test("posting tool declares a private, non-indexed head on its live route", () => {
  assert.ok(head.includes('<meta name="robots" content="noindex,nofollow">'));
  assert.ok(head.includes(`<link rel="canonical" href="${route}">`));
  assert.equal((head.match(/name="robots"/g) || []).length, 1);
  assert.equal((head.match(/rel="canonical"/g) || []).length, 1);
  assert.ok(!head.includes('property="og:'));
  assert.ok(!head.includes('name="twitter:'));
});

test("posting stays exact-tap gated and honest", () => {
  assert.match(html, /Nothing posts without your exact tap on a network; each network confirms its own result\./);
  assert.match(html, /nothing posts without your exact tap on a network below/);
  assert.match(html, /No automatic posting\./);
  assert.match(html, /id="shareConsent" type="checkbox"/);
});
