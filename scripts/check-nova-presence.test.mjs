// Nova presence regression: honest states only, no fake inbox/dispatch.
// Static guard — no network, no provider call.
import assert from "node:assert/strict";
import { readFile, stat } from "node:fs/promises";

const mjs = await readFile(new URL("../pulse/nova-pilot.mjs", import.meta.url), "utf8");
const css = await readFile(new URL("../pulse/nova-pilot.css", import.meta.url), "utf8");
const html = await readFile(new URL("../pulse/my-pulse/index.html", import.meta.url), "utf8");

// All 8 honest states + 3 sizes exist in the state map / size list.
for (const s of ["greeting", "listening", "thinking", "speaking", "working", "done", "boundary", "away"]) {
  assert.ok(mjs.includes(s + ":"), "state present: " + s);
  assert.ok(css.includes('[data-state="' + s + '"]') || ["thinking", "speaking", "working"].includes(s), "state styled or pose-only: " + s);
}
for (const size of ["porch", "companion", "chip"]) {
  assert.ok(mjs.includes('"' + size + '"'), "size present: " + size);
  assert.ok(css.includes('[data-size="' + size + '"]'), "size styled: " + size);
}

// Only real local events drive states today; reserved states never auto-fire.
assert.ok(mjs.includes('setNovaState("away")'), "away settles while chat closed");
assert.ok(mjs.includes('setNovaState("done"'), "done only on real copy");
assert.ok(mjs.includes('setNovaState("boundary"'), "boundary on closed-inbox explanation");
assert.ok(!mjs.includes('setNovaState("thinking")'), "thinking reserved for backend feed");
assert.ok(!mjs.includes('setNovaState("working")'), "working reserved for backend feed");
assert.ok(!mjs.includes('setNovaState("listening")'), "listening reserved for backend feed");

// No fake input, typing, provider call, or charge path in the pilot surface.
for (const banned of ["textarea", "contentEditable", "fetch(", "XMLHttpRequest", "isTyping"]) {
  assert.ok(!mjs.includes(banned), "no fake surface: " + banned);
}
assert.ok(mjs.includes("no fake inbox"), "honest inbox copy kept");

// Accessibility + motion + brand.
assert.ok(mjs.includes('aria-live'), "state label announced");
assert.ok(mjs.includes('aria-pressed'), "size toggle pressed state");
assert.ok(css.includes("prefers-reduced-motion"), "reduced-motion stills");
assert.ok(css.includes("2.2s"), "ring pulse 2.2s");
assert.ok(css.includes("#7C3AED"), "Pulse purple");
assert.ok(!css.toLowerCase().includes("#0866ff"), "never FB blue");

// Cache-busted entry points match.
assert.ok(html.includes("nova-pilot.mjs?v=20261231-chip-motion"));
assert.ok(html.includes("nova-pilot.css?v=20261231-chip-motion"));

// Pose assets exist and stay inside the size budget (<450KB total).
let total = 0;
for (const pose of ["nova-idle.webp", "nova-thinking.webp", "nova-speaking.webp", "nova-working.webp"]) {
  const info = await stat(new URL("../pulse/assets/nova/" + pose, import.meta.url));
  assert.ok(info.size > 0, "asset present: " + pose);
  total += info.size;
}
assert.ok(total < 450_000, "presence assets under 450KB, got " + total);

// Compact Chip default, tap to expand (Founder Dec 28 rework).
assert.ok(mjs.includes('chip.dataset.size = "chip"'), "chip is the default size");
assert.ok(!mjs.includes('stage.dataset.size = "companion";\n  stage.dataset.state') || mjs.includes("stage.hidden = true"), "stage starts folded");
assert.ok(mjs.includes("stage.hidden = true"), "expanded stage hidden until tap");
assert.ok(mjs.includes('setAttribute("aria-expanded", "false")'), "chip starts collapsed for AT");
assert.ok(mjs.includes('setSize(chip.getAttribute("aria-expanded") === "true" ? "chip" : "companion")'), "tap toggles chip/companion");
assert.ok(css.includes(".nova-chipbar"), "chip bar styled");
assert.ok(css.includes("min-height:68px"), "chip tap target >=44px");
assert.ok(css.includes(".nova-stage[hidden]"), "hidden stage really hidden");

// Folded Chip face animates like the expanded figure (Dec 31 fix):
// greeting wave + breathe, done bounce, away/boundary still,
// reduce-motion stills the Chip too, greeting timer restarts on expand.
assert.ok(css.includes('.nova-chipbar[data-state="greeting"] .nova-chip-face{animation:nova-breathe'), "chip face waves on greeting");
assert.ok(css.includes('.nova-chipbar[data-state="done"] .nova-chip-face{animation:nova-bounce'), "chip face bounces on done");
assert.ok(css.includes('.nova-chipbar[data-state="away"] .nova-chip-face{animation:none'), "chip face still when away");
assert.ok(css.includes('.nova-stage[data-state="away"] .nova-figure{animation:none'), "stage figure still when away");
assert.ok(css.includes(".nova-chipbar,.nova-chip-face,.nova-chevron{animation:none!important"), "reduced-motion stills chip face");
assert.ok(mjs.includes("function armGreeting()"), "greeting timer is managed");
assert.ok(mjs.includes('expanded && stage.dataset.state === "greeting"'), "expand restarts greeting wave");

console.log("nova-presence: PASS (8 states, chip default + tap expand, honest-only wiring, assets " + total + "B)");
