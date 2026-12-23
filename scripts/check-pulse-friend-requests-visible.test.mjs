import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

const home = await readFile(new URL("../pulse/home/index.html", import.meta.url), "utf8");
const redesign = await readFile(new URL("../pulse/pulse-redesign.css", import.meta.url), "utf8");
const social = await readFile(new URL("../messenger/social-v1.mjs", import.meta.url), "utf8");
const familiar = await readFile(new URL("../pulse/pulse-familiar.css", import.meta.url), "utf8");
const stage = await readFile(new URL("../pulse/home-stage.mjs", import.meta.url), "utf8");

// Visual Home must offer a reachable Friends entry (rail, Menu tile, mobile More).
assert.ok((home.match(/data-feed="friends"/g) || []).length >= 3, "Friends entry points missing on visual Home");
// Requests list lives inside the Friends panel in the center column, not the
// right rail that phones hide.
const panel = home.slice(home.indexOf('id="friendsPanel"'), home.indexOf('id="pulseWatchView"'));
assert.match(panel, /id="friendItems"/);
assert.match(panel, /id="pulseMemberItems"/);
// Incoming requests badge the Friends entries and load on boot.
assert.match(home, /data-friend-request-badge/);
assert.match(social, /direction==="incoming"/);
assert.match(social, /data-friend-request-badge/);
// One social module instance: Home and home-stage share the same cache pin.
const pin = home.match(/social-v1\.mjs\?v=([\w-]+)/)[1];
assert.ok(stage.includes(`social-v1.mjs?v=${pin}`), "home-stage social pin must match Home");
// The runtime bottom-bar Create circle rule must not leak onto visual Home's
// tab-create button (giant blue "Create" overlap on Shanique's phone).
assert.match(redesign, /\.pulse-bottombar #pulseCreateBottom/);
assert.doesNotMatch(redesign, /^\s+#pulseCreateBottom \{/m);
assert.doesNotMatch(redesign, /body\.pulse-body #pulseCreateBottom \{/);
console.log("pulse friend-request visibility + Create tab scope: ok");
assert.match(home, /id="pulseFriendRequestAlert"/);
assert.ok((home.match(/data-friend-request-badge/g)||[]).length>=4,"bell/Menu badges missing");
assert.match(social, /pulseFriendRequestAlertText/);
assert.ok(social.lastIndexOf("void loadFriends();") < social.lastIndexOf("await loadFeed();"),"friends must load independently of feed");
assert.match(familiar, /scroll-padding-inline:12px/);
