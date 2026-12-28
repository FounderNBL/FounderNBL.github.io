import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// Founder Dec 20: Pulse purple primary, never Facebook blue. The redesign
// sheet loads late and its --pulse-accent token drives brand/create/focus,
// so the token itself must be purple in every theme + the shell repair.
const css = await readFile(new URL("../pulse/pulse-redesign.css", import.meta.url), "utf8");
assert.doesNotMatch(css, /#0866ff|#0757d6|rgba\(\s*8,\s*102,\s*255/i,
  "no Facebook blue tokens in pulse-redesign.css");
assert.ok((css.match(/--pulse-accent:\s*#7c3aed/g) || []).length >= 4,
  "purple accent token in light/dark/auto themes and shell repair");
assert.match(css, /--pulse-focus:\s*#7c3aed/);
for (const page of ["../pulse/index.html", "../pulse/home/index.html", "../pulse/connect/index.html"]) {
  const html = await readFile(new URL(page, import.meta.url), "utf8");
  assert.match(html, /pulse-redesign\.css\?v=20261225-purple-accent/,
    page + " must cache-bust the purple accent sheet");
  // Inline tokens count too: a late sheet overriding FB blue today does
  // not make the blue token safe to keep (reorder/new usage revives it).
  // Connect's --fb source-label blue (#1877f2) is not Pulse's accent.
  assert.doesNotMatch(html, /#0866ff|#0757d6|#4a90f5|rgba\(\s*8,\s*102,\s*255/i,
    page + " must not carry Facebook blue tokens inline");
  // Same rule for the old orange primary: inline styles win over the
  // purple sheet, so an inline orange dot/token renders orange today,
  // not just after a reorder. Source-label colors are unaffected.
  assert.doesNotMatch(html, /#e8480c|#ffe9de|#3a1e12/i,
    page + " must not carry old orange primary tokens inline");
}
// My Pulse carries its own inline tokens and loads pulse-purple.css late;
// the inline values must already be purple so a sheet reorder/removal
// cannot revive the old orange primary (same latent-token rule as #885).
const myPulse = await readFile(new URL("../pulse/my-pulse/index.html", import.meta.url), "utf8");
assert.match(myPulse, /pulse-purple\.css\?v=20261220-universal-purple/,
  "my-pulse must load the universal purple sheet");
assert.doesNotMatch(myPulse, /#e8480c|#ffe9de|#3a1e12/i,
  "my-pulse must not carry latent orange primary tokens inline");
assert.match(myPulse, /--pulse:\s*#7c3aed/i, "my-pulse inline --pulse is Pulse purple");

console.log("pulse purple accent: ok");
