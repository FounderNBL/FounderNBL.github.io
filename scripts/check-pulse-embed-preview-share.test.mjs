// The public social post preview (/pulse/embed-preview.html) is a live,
// indexable Pulse page families can share, but it declared no canonical
// and no Open Graph / Twitter card -- a shared link rendered bare, the
// same gap fixed for Pulse home, My Pulse, the Guide and Connect.
// Audited 2027-01-02 (Nova Desk shift, Pulse rotation). This pins the
// complete share card to the live route with the existing Pulse
// World-card artwork, and pins the honest read-only copy: public posts
// only, not a login/repost/DM/download, nothing collected. A later edit
// must not quietly turn this preview into a login or collection surface
// while keeping the share card.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "pulse/embed-preview.html"), "utf8");
const head = html.split(/<\/head>/i)[0];
const route = "https://newbeansland.org/pulse/embed-preview.html";
const artwork = "https://newbeansland.org/NBL_Pulse_Worldcard.png";

test("embed preview declares a complete share card on its live route", () => {
  assert.ok(head.includes(`<link rel="canonical" href="${route}">`));
  assert.ok(head.includes(`<meta property="og:url" content="${route}">`));
  assert.ok(head.includes('<meta property="og:type" content="website">'));
  assert.ok(head.includes('<meta property="og:site_name" content="New Beansland">'));
  assert.ok(head.includes(`<meta property="og:image" content="${artwork}">`));
  assert.ok(head.includes(`<meta name="twitter:image" content="${artwork}">`));
  assert.ok(head.includes('<meta name="twitter:card" content="summary_large_image">'));
  assert.equal((head.match(/property="og:/g) || []).length, 7);
  assert.equal((head.match(/name="twitter:/g) || []).length, 4);
});

test("embed preview copy stays honest: public, read-only, nothing collected", () => {
  assert.ok(head.includes('<meta name="robots" content="index,follow">'));
  assert.match(html, /read-only demonstration of external posts—not a login, repost, DM or download/);
  assert.match(html, /Public posts only\./);
  assert.match(html, /No credentials, API keys, private messages, post text or analytics are collected by this preview\./);
});
