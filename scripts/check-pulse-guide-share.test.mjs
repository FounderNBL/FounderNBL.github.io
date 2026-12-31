// The Pulse Guide is the public, indexable explainer for Pulse and for
// Nova in My Pulse (canonical + robots index,follow), and it is the link
// shared for audience growth. Audited 2026-12-31: it declared no Open
// Graph or Twitter card at all, so shared links rendered bare, and its
// meta description never mentioned Nova even though the guide carries
// the Nova section. This pins a complete share card reusing the existing
// Pulse World-card artwork (same image as pulse/index.html), a canonical
// og:url, and honest gated copy: Nova guides are live, Nova chat is not
// open yet -- the card must never claim otherwise.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const html = readFileSync(join(root, "pulse/guide.html"), "utf8");
const head = html.split(/<\/head>/i)[0];

function meta(attr, key) {
  const tags = [...head.matchAll(new RegExp(`<meta[^>]*\\b${attr}="${key}"[^>]*>`, "gi"))];
  assert.equal(tags.length, 1, `expected exactly one ${attr}="${key}", got ${tags.length}`);
  return tags[0][0].match(/\bcontent="([^"]*)"/)?.[1] ?? "";
}

test("guide share card is complete and canonical", () => {
  assert.equal(meta("property", "og:type"), "website");
  assert.equal(meta("property", "og:site_name"), "New Beansland");
  assert.equal(meta("property", "og:url"), "https://newbeansland.org/pulse/guide.html");
  assert.ok(head.includes('<link rel="canonical" href="https://newbeansland.org/pulse/guide.html">'),
    "og:url must match the canonical link");
  assert.equal(meta("name", "twitter:card"), "summary_large_image");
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

test("description names Nova and stays honest about the gate", () => {
  const desc = meta("name", "description");
  assert.match(desc, /Nova/, "description must mention Nova");
  assert.match(desc, /Nova chat is not open yet/, "description must not imply Nova chat is live");
  assert.equal(meta("property", "og:description"), desc);
  assert.equal(meta("name", "twitter:description"), desc);
  assert.match(html, /Nova chat is not open on the public Pulse surface/,
    "guide body gated copy must remain");
});
