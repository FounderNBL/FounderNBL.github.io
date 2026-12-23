import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const home = await readFile(new URL("../pulse/home/index.html", import.meta.url), "utf8");
const css = await readFile(new URL("../pulse/pulse-familiar.css", import.meta.url), "utf8");
const stage = await readFile(new URL("../pulse/home-stage.mjs", import.meta.url), "utf8");

// Familiar layout layer loads after universal purple so it wins on Home.
assert.ok(home.indexOf("/pulse/pulse-familiar.css") > home.indexOf("/pulse/pulse-purple.css"),
  "familiar layout CSS must load after pulse-purple.css");
// Lowercase pulse wordmark, purple identity, never Facebook blue.
assert.match(home, /<span class="brand-name">pulse<\/span>/);
assert.doesNotMatch(css, /#0866ff|#1877f2|#0757d6/i, "no Facebook blue in familiar layout");
assert.match(css, /--pulse-purple:#7c3aed/);
assert.match(css, /--nbl-gold:#d4af37/);
// Messages button is ours: gold bubble with purple pulse line, no Meta glyph.
assert.match(home, /class="round-btn pulse-messages-btn" aria-label="Messages"/);
assert.match(home, /pulse-gold-bubble/);
assert.match(home, /fill="#d4af37"/);
assert.doesNotMatch(home, /5\.5-5\.9 2\.6 2\.7 4\.9-2\.7/, "Meta messenger glyph must not return");
// Story cards: tall familiar cards fed by real feed videos + destinations.
assert.match(css, /\.pulse-highlight\{[^}]*width:106px; height:178px/);
assert.match(css, /@media \(max-width:760px\)[\s\S]*\.pulse-highlight\{ flex-basis:96px; width:96px; height:164px; \}/);
assert.match(home, /id="pulseStoryFeedVideos"/);
// Create story opens the real composer; no fake story surface or people.
assert.match(home, /id="pulseCreateStory"[^>]*>[\s\S]*?Create story/);
assert.match(stage, /#pulseCreateStory[\s\S]*#pulseComposerTriggerBtn/);
assert.doesNotMatch(home + css, /Maya Chen|Marcus Reid|June Park|Amara|1\.2K watching|watching</,
  "no invented people or counts from the reference mock");
// Bottom bar Create is purple with gold ring.
assert.match(css, /\.tabbar \.tab-create \.fab\{[^}]*var\(--pulse-purple\)/);
console.log("pulse familiar layout: ok");
const stageCss = await readFile(new URL("../pulse/home-stage.css", import.meta.url), "utf8");
assert.doesNotMatch(stageCss, /flex: 0 0 76px|width: 56px/, "dead circle story rail must not override familiar cards");
assert.match(css, /scroll-padding-inline:12px/);
assert.ok((home.match(/data-friend-request-badge/g)||[]).length>=4);
