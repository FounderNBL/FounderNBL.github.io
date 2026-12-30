// Every fragment link on a Pulse page must land somewhere real: a
// same-page "#anchor" needs that id on the page, and a "page.html#anchor"
// (including Pulse's cross-links into Still / Messenger / account / studio)
// needs that file in the repo with that id on it. A dead fragment fails
// silently in the browser — the member just lands at the top of a page.
// Found 2026-12-29: the Pulse footer "Protected University" link pointed
// at /university-campus.html#nbl-social, but that page is now a redirect
// stub with no such id. External links are out of scope here.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join, normalize } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PAGES = [
  "pulse/index.html", "pulse/home/index.html", "pulse/my-pulse/index.html",
  "pulse/connect/index.html", "pulse/guide.html", "pulse/publish.html",
  "pulse/embed-preview.html", "pulse/tiktok-callback.html",
  "pulse/bring-it-to-life/index.html", "pulse/nova-moment/index.html",
];
const cache = new Map();
const read = (path) => {
  if (!cache.has(path)) cache.set(path, readFileSync(join(root, path), "utf8"));
  return cache.get(path);
};
const idsOf = (path) =>
  new Set([...read(path).matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));

function resolveTarget(page, hrefPath) {
  if (hrefPath === "") return page;
  let rel = hrefPath.startsWith("/")
    ? hrefPath.slice(1)
    : normalize(join(dirname(page), hrefPath));
  if (rel.endsWith("/")) rel += "index.html";
  else if (!rel.split("/").pop().includes(".")) rel += "/index.html";
  return rel;
}

for (const page of PAGES) {
  test(`${page}: internal fragment links land`, () => {
    for (const [, href] of read(page).matchAll(/href="([^"]+)"/g)) {
      if (/^(https?:|mailto:|tel:|javascript:|data:)/.test(href)) continue;
      const [beforeHash, fragment] = href.split("#");
      if (!fragment) continue;
      const target = resolveTarget(page, beforeHash.split("?")[0]);
      assert.ok(
        existsSync(join(root, target)),
        `${href}: target file ${target} not in repo`,
      );
      assert.ok(
        idsOf(target).has(fragment),
        `${href}: no id="${fragment}" on ${target}`,
      );
    }
  });
}
