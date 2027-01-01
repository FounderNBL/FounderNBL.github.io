// My Pulse is Nova's resident headquarters in Pulse and a link residents
// share. Audited 2027-01-01 (Nova rotation): it declared no Open Graph or
// Twitter card, no canonical and no theme-color, so a shared My Pulse link
// rendered bare and mobile browser chrome did not carry Pulse purple --
// the same gap fixed for the Pulse Guide and Pulse Connect on 2026-12-31.
// This pins a complete share card reusing the existing Pulse World-card
// artwork (same image as pulse/index.html, guide.html and connect/), a
// canonical og:url, Pulse-purple theme-color, and honest gated copy:
// My Pulse is private, Nova guides are live, Nova chat is not open yet
// and resident dispatch is OFF -- the card must never claim otherwise.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "pulse/my-pulse/index.html"), "utf8");
const head = html.split(/<\/head>/i)[0];

function meta(attr, key) {
  const tags = [...head.matchAll(new RegExp(`<meta[^>]*\\b${attr}="${key}"[^>]*>`, "gi"))];
  assert.equal(tags.length, 1, `expected exactly one ${attr}="${key}", got ${tags.length}`);
  return tags[0][0].match(/\bcontent="([^"]*)"/)?.[1] ?? "";
}

test("my-pulse share card is complete and canonical", () => {
  assert.equal(meta("property", "og:type"), "website");
  assert.equal(meta("property", "og:site_name"), "New Beansland");
  assert.equal(meta("property", "og:url"), "https://newbeansland.org/pulse/my-pulse/");
  assert.ok(head.includes('<link rel="canonical" href="https://newbeansland.org/pulse/my-pulse/">'),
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

test("description stays honest: private, guides live, chat not open", () => {
  const desc = meta("name", "description");
  assert.match(desc, /private headquarters/, "description must say private");
  assert.match(desc, /Nova guides are live/, "description must name live Nova guides");
  assert.match(desc, /Nova chat is not open yet/, "description must not imply Nova chat is live");
  assert.equal(meta("property", "og:description"), desc);
  assert.equal(meta("name", "twitter:description"), desc);
  assert.match(html, /Nova chat is not open yet and resident dispatch is OFF/,
    "My Pulse body gated copy must remain");
});
