import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const r=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const html=r("pulse/index.html"),ui=r("pulse/redesign.mjs"),css=r("pulse/pulse-redesign.css"),live=r("pulse/live.mjs");
const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
assert.equal(ids.length,new Set(ids).size,"duplicate DOM IDs");
for(const id of ["pulseUnifiedInbox","pulseMemberInbox","pulseInstagramInbox","pulseLive","pulseLiveScreenOnly","pulseLiveCameraToggle","pulseLiveDestination","pulseGoogleCheck","pulseLiveStreamOnlyNote","pulseComposerSheet","postForm","pulseBottomBar","pulseMenuView","pulseLiveView","pulseSearch","pulseLiveNow"]){assert.equal(ids.filter(x=>x===id).length,1,"missing/duplicate "+id)}
assert.match(html,/pulse\/tiktok-callback\.html/);
assert.doesNotMatch(html,/<iframe|pulseMessengerFrame/);
assert.match(live,/const slot = \$\("#pulseLiveView"\)/);
assert.match(live,/liveApi\("google-check", \{\}, "required"\)/);
assert.match(live,/readiness\.ready === true/);
assert.match(live,/const destination = "pulse"/);
assert.match(live,/show\("#pulseLiveDestinationOption", false\)/);
assert.match(live,/show\("#pulseGoogleCheck", false\)/);
assert.match(html,/Google and Facebook relays are paused for this test/);
assert.match(html,/Check Google relay setup \(no stream\)/);
assert.match(ui,/pulseUnifiedInboxNav/);
assert.match(ui,/pulse-appearance/);
assert.doesNotMatch(ui,/fetch\s*\(/);
assert.match(css,/html\[data-theme="dark"\]/);
console.log("Muse Pulse website reconciliation: source invariants PASS");

// Actual desktop regression: old body tokens masked root accent, absolute navigation overlapped search, and the center track clipped content.
assert.match(html,/pulse-redesign\.css\?v=20261225-purple-accent/);
assert.match(css,/html body\.pulse-body\s*\{\s*--pulse-accent:#7c3aed/);
assert.doesNotMatch(css,/#0866ff|#0757d6/i,"no Facebook blue accent in Pulse redesign");
assert.match(css,/\.pulse-topbar \.pulse-tabs \{position:static;transform:none/);
assert.match(css,/grid-template-columns:minmax\(0,1fr\); min-width:0; max-width:100%; width:100%;/);
assert.match(css,/\.pulse-grid \{width:100%;min-width:0;block-size:auto/);
assert.match(css,/\.pulse-grid > \.pulse-main > \* \{min-width:0;max-width:100%/);
console.log("Pulse shell cascade source contract PASS");
