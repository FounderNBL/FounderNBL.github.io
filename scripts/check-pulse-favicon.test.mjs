// Every Pulse page must declare a favicon whose local target exists in
// the repo, so browser tabs / bookmarks / home-screen shortcuts show the
// Pulse mark instead of a blank globe. Audited 2026-12-30: 7/10 pages
// had one; embed-preview, bring-it-to-life and nova-moment had none and
// now use the same /NBL%20Pulse_Icon.png as the other Pulse pages.
// This pins that state; no existing Pulse pin checked the icon link.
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
  test(`${page}: favicon declared and target exists`, () => {
    const html = readFileSync(join(root, page), "utf8");
    const head = html.split(/<\/head>/i)[0];
    const icons = [...head.matchAll(/<link[^>]*\brel="(?:shortcut )?icon"[^>]*>/gi)];
    assert.ok(icons.length >= 1, "no <link rel=\"icon\"> in <head>");
    for (const [tag] of icons) {
      const href = tag.match(/\bhref="([^"]+)"/)?.[1];
      assert.ok(href, `icon link without href: ${tag}`);
      assert.ok(href.startsWith("/"), `icon href not site-local: ${href}`);
      const target = decodeURIComponent(href.split(/[?#]/)[0].slice(1));
      assert.ok(existsSync(join(root, target)), `icon target missing from repo: ${href}`);
    }
  });
}
