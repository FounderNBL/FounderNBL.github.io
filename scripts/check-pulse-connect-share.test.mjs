// Pulse Connect is the shareable door to private member DMs and calls in
// Pulse. Audited 2026-12-31 (Pulse rotation): it declared no Open Graph or
// Twitter card, no canonical and no theme-color, so a shared Connect link
// rendered bare and mobile browser chrome did not carry Pulse purple.
// This pins a complete share card reusing the existing Pulse World-card
// artwork (same image as pulse/index.html and pulse/guide.html), a
// canonical og:url, Pulse-purple theme-color, and honest copy: Connect is
// private and sign-in is required -- the card must never imply public or
// anonymous messaging.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "pulse/connect/index.html"), "utf8");
const head = html.split(/<\/head>/i)[0];

function meta(attr, key) {
  const tags = [...head.matchAll(new RegExp(`<meta[^>]*\\b${attr}="${key}"[^>]*>`, "gi"))];
  assert.equal(tags.length, 1, `expected exactly one ${attr}="${key}", got ${tags.length}`);
  return tags[0][0].match(/\bcontent="([^"]*)"/)?.[1] ?? "";
}

test("connect share card is complete and canonical", () => {
  assert.equal(meta("property", "og:type"), "website");
  assert.equal(meta("property", "og:site_name"), "New Beansland");
  assert.equal(meta("property", "og:url"), "https://newbeansland.org/pulse/connect/");
  assert.ok(head.includes('<link rel="canonical" href="https://newbeansland.org/pulse/connect/">'),
    "og:url must match the canonical link");
  assert.equal(meta("name", "twitter:card"), "summary_large_image");
  assert.equal(meta("name", "theme-color"), "#7c3aed");
  for (const key of ["og:title", "og:description", "og:image", "og:image:alt"])
    assert.ok(meta("property", key), `${key} must be non-empty`);
  for (const key of ["twitter:title", "twitter:description", "twitter:image"])
    assert.ok(meta("name", key), `${key} must be non-empty`);
});

test("share image is the existing Pulse World-card artwork in this repo", () => {
  assert.equal(meta("property", "og:image"), "https://newbeansland.org/NBL_Pulse_Worldcard.png");
  assert.equal(meta("name", "twitter:image"), meta("property", "og:image"));
  assert.ok(existsSync(join(root, "NBL_Pulse_Worldcard.png")),
    "og:image target missing from repo");
});

test("description stays honest: private, sign-in required", () => {
  const desc = meta("name", "description");
  assert.match(desc, /private member DMs and calls/, "description must say private");
  assert.match(desc, /Sign in/, "description must require sign-in");
  assert.equal(meta("property", "og:description"), desc);
  assert.equal(meta("name", "twitter:description"), desc);
});
