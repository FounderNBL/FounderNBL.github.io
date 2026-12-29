// Every Pulse page: lang, viewport, unique title, no duplicate ids,
// exactly one h1, heading levels never skip, every img carries alt.
// Embedded views (Connect / My Pulse panels inside pulse/index.html)
// are sections of that page, so their titles are h2, not extra h1s —
// a screen reader outline with seven h1s has no top level.
// Complements the meta-description and skip-main pins.
import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PAGES = [
  "pulse/index.html", "pulse/home/index.html", "pulse/my-pulse/index.html",
  "pulse/connect/index.html", "pulse/guide.html", "pulse/publish.html",
  "pulse/embed-preview.html", "pulse/tiktok-callback.html",
  "pulse/bring-it-to-life/index.html", "pulse/nova-moment/index.html",
  // pulse/@ShiaNBL/index.html is a redirect stub (no heading by design).
];
const titles = new Map();
for (const page of PAGES) {
  test(`${page}: page structure`, () => {
    const html = readFileSync(join(root, page), "utf8");
    assert.match(html, /<html lang="en">/, "html lang=en");
    assert.match(html, /<meta name="viewport" content="width=device-width, ?initial-scale=1[,"]/, "viewport");
    const title = html.match(/<title>([^<]+)<\/title>/);
    assert.ok(title, "title present");
    assert.ok(!titles.has(title[1]), `title duplicates ${titles.get(title[1])}`);
    titles.set(title[1], page);
    const ids = [...html.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]);
    assert.equal(new Set(ids).size, ids.length, "no duplicate ids");
    const heads = [...html.matchAll(/<h([1-6])[\s>]/g)].map((m) => Number(m[1]));
    assert.equal(heads.filter((h) => h === 1).length, 1, "exactly one h1");
    for (let i = 1; i < heads.length; i++)
      assert.ok(heads[i] <= heads[i - 1] + 1, `heading skip h${heads[i - 1]}->h${heads[i]}`);
    for (const img of html.match(/<img[^>]*>/g) || [])
      assert.ok(/ alt="/.test(img), `img without alt: ${img.slice(0, 80)}`);
  });
}
