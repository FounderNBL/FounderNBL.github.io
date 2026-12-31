// Every Pulse page must link the Pulse web app manifest and an
// apple-touch-icon, so install / Add to Home Screen works from the page a
// resident is actually on (Home, My Pulse, Connect), not only from the
// /pulse/ landing page. Audited 2026-12-31: only pulse/index.html linked
// /pulse/manifest.webmanifest and no Pulse page declared an
// apple-touch-icon, so iOS home-screen shortcuts fell back to a page
// screenshot and install prompts could not trigger from 9/10 pages.
// This pins that state; the favicon pin covers rel="icon" only.
import { test } from "node:test";
import assert from "node:assert/strict";
import { existsSync, readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const root = join(dirname(fileURLToPath(import.meta.url)), "..");
const PAGES = [
  "pulse/index.html", "pulse/home/index.html", "pulse/my-pulse/index.html",
  "pulse/connect/index.html", "pulse/guide.html", "pulse/publish.html",
  "pulse/embed-preview.html", "pulse/tiktok-callback.html",
  "pulse/bring-it-to-life/index.html", "pulse/nova-moment/index.html",
];
for (const page of PAGES) {
  test(`${page}: manifest + apple-touch-icon declared, targets exist`, () => {
    const html = readFileSync(join(root, page), "utf8");
    const head = html.split(/<\/head>/i)[0];
    for (const rel of ["manifest", "apple-touch-icon"]) {
      const tags = [...head.matchAll(new RegExp(`<link[^>]*\\brel="${rel}"[^>]*>`, "gi"))];
      assert.equal(tags.length, 1, `expected exactly one rel="${rel}" in <head>, got ${tags.length}`);
      const href = tags[0][0].match(/\bhref="([^"]+)"/)?.[1];
      assert.ok(href, `${rel} link without href: ${tags[0][0]}`);
      assert.ok(href.startsWith("/"), `${rel} href not site-local: ${href}`);
      const target = decodeURIComponent(href.split(/[?#]/)[0].slice(1));
      assert.ok(existsSync(join(root, target)), `${rel} target missing from repo: ${href}`);
    }
    assert.ok(head.includes('href="/pulse/manifest.webmanifest"'),
      "manifest link must point at the shared Pulse manifest");
  });
}
test("shared Pulse manifest keeps its identity and scope", () => {
  const manifest = JSON.parse(readFileSync(join(root, "pulse/manifest.webmanifest"), "utf8"));
  assert.equal(manifest.id, "/pulse/");
  assert.equal(manifest.start_url, "/pulse/");
  assert.equal(manifest.scope, "/pulse/");
  assert.equal(manifest.display, "standalone");
});
