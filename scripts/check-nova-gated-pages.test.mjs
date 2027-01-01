// Nova Moment and Bring It To Life are gated Nova surfaces: merged live
// Dec 28, 2026, but resident dispatch is OFF, there are no charges, and
// production still needs the credits backend, Founder prices and the
// Founder production word. Audited 2027-01-01 (Nova rotation): both pages
// carried honest not-live copy and robots noindex, but declared no
// canonical and no theme-color, and nothing pinned the gated copy -- a
// later edit could quietly drop "not live" / noindex and present a gated
// feature as open. This pins canonical + Pulse-purple theme-color, keeps
// robots noindex, and pins the honest gated wording. Deliberately no
// Open Graph / Twitter share card: these pages are not promoted for
// sharing while gated. Opening either feature must update this checker
// in the same change, on purpose.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");

const pages = [
  {
    path: "pulse/nova-moment/index.html",
    canonical: "https://newbeansland.org/pulse/nova-moment/",
    robots: "noindex",
    description:
      "Nova Moment is approval-first and not live for residents yet. Nothing is made or posted without your authenticated yes.",
    bodyMustSay: [
      /Nova Moment is not live yet/,
      /resident dispatch OFF/,
      /no generation, no publish and no charge/,
      /authenticated yes/,
    ],
  },
  {
    path: "pulse/bring-it-to-life/index.html",
    canonical: "https://newbeansland.org/pulse/bring-it-to-life/",
    robots: "noindex,nofollow",
    description:
      "Bring It To Life is a gated DEV prototype, not live for residents. No charges and no provider call from this page.",
    bodyMustSay: [
      /DEV prototype — not live for residents\. Resident dispatch is OFF\./,
      /No charges and no provider call from this page/,
      /Founder production word/,
    ],
  },
];

function meta(head, key) {
  const tags = [...head.matchAll(new RegExp(`<meta[^>]*\\bname="${key}"[^>]*>`, "gi"))];
  assert.equal(tags.length, 1, `expected exactly one name="${key}", got ${tags.length}`);
  return tags[0][0].match(/\bcontent="([^"]*)"/)?.[1] ?? "";
}

for (const page of pages) {
  test(`${page.path} stays honestly gated with canonical + theme-color`, () => {
    const html = readFileSync(join(root, page.path), "utf8");
    const head = html.split(/<\/head>/i)[0];
    assert.ok(
      head.includes(`<link rel="canonical" href="${page.canonical}">`),
      "canonical must name this page's own URL",
    );
    assert.equal(meta(head, "theme-color"), "#7c3aed", "Pulse-purple theme-color");
    assert.equal(meta(head, "robots"), page.robots, "gated page stays noindex");
    assert.equal(meta(head, "description"), page.description,
      "description must keep saying not live / no charges");
    assert.doesNotMatch(head, /property="og:|name="twitter:/,
      "no share-card promotion while gated");
    for (const phrase of page.bodyMustSay)
      assert.match(html, phrase, `body must keep gated wording ${phrase}`);
  });
}
