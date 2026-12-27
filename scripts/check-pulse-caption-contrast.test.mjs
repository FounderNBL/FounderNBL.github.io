import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// Dec 26 2026: Beat caption was near-white (#f5f1f9/#f5effb, a leftover
// dark-skin hard-code) on the white light-mode card — unreadable. Caption
// color must ride the theme token in every sheet that styles .social-body,
// and the token pair must clear WCAG AAA contrast in light, dark and auto.
const sheets = ["pulse-skin.css", "pulse-reference-ui.css", "pulse-redesign.css"];
for (const sheet of sheets) {
  const css = await readFile(new URL("../pulse/" + sheet, import.meta.url), "utf8");
  assert.doesNotMatch(css, /#f5f1f9|#f5effb/i, sheet + " must not hard-code near-white caption text");
  for (const rule of css.match(/\.social-body\s*\{[^}]*\}/g) || []) {
    if (/color\s*:/.test(rule)) {
      assert.match(rule, /color\s*:\s*var\(--pulse-text\)/, sheet + " caption color must use --pulse-text: " + rule);
    }
  }
}

const redesign = await readFile(new URL("../pulse/pulse-redesign.css", import.meta.url), "utf8");
function token(block, name) {
  const m = block.match(new RegExp(name + ":\\s*(#[0-9a-f]{6})", "i"));
  assert.ok(m, name + " token present");
  return m[1];
}
function luminance(hex) {
  const c = [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16) / 255)
    .map((v) => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * c[0] + 0.7152 * c[1] + 0.0722 * c[2];
}
function contrast(a, b) {
  const [hi, lo] = [luminance(a), luminance(b)].sort((x, y) => y - x);
  return (hi + 0.05) / (lo + 0.05);
}
const light = redesign.match(/html\[data-theme="light"\] \{[^}]*\}/)[0];
const dark = redesign.match(/html\[data-theme="dark"\] \{[^}]*\}/)[0];
const autoDark = redesign.match(/@media \(prefers-color-scheme: dark\) \{\s*html\[data-theme="auto"\] \{[^}]*\}/)[0];
for (const [name, block] of [["light", light], ["dark", dark], ["auto-dark", autoDark]]) {
  const ratio = contrast(token(block, "--pulse-text"), token(block, "--pulse-surface"));
  assert.ok(ratio >= 7, name + " caption contrast " + ratio.toFixed(2) + ":1 must be >= 7:1");
  console.log(name + " caption contrast " + ratio.toFixed(2) + ":1");
}
// Auto in light OS uses the light tokens (asserted above via html[data-theme="auto"] repair).
assert.match(redesign, /html\[data-theme="auto"\]\{--pulse-text:#050505/);

for (const page of ["../pulse/index.html", "../pulse/home/index.html"]) {
  const html = await readFile(new URL(page, import.meta.url), "utf8");
  assert.match(html, /pulse-skin\.css\?v=20261226-caption-contrast/, page + " must cache-bust the fixed skin sheet");
}
const index = await readFile(new URL("../pulse/index.html", import.meta.url), "utf8");
assert.match(index, /pulse-reference-ui\.css\?v=20261226-caption-contrast/);
console.log("pulse caption contrast: ok");
