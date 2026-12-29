import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=(p)=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const home=read("pulse/home/index.html"), pulse=read("pulse/index.html"),
 connect=read("pulse/connect/index.html"), myPulse=read("pulse/my-pulse/index.html"),
 guide=read("pulse/guide.html"), bitl=read("pulse/bring-it-to-life/index.html"),
 moment=read("pulse/nova-moment/index.html"), publish=read("pulse/publish.html");

test("Pulse home does not claim Stories and names Pulse Connect",()=>{
 assert.ok(!home.includes("Create story"));
 assert.ok(home.includes("Create Beat"));
 assert.ok(home.includes("Stories is not an active Pulse feature"));
 assert.ok(home.includes('aria-label="Pulse Connect messages"'));
 assert.ok(home.includes('<span class="rl-label">Pulse Connect</span>'));
 assert.ok(!pulse.includes("<strong>◯ Stories</strong>"));
 assert.ok(pulse.includes("Pulse Connect</strong><small>Private member DMs and calls"));
});
test("Nova guide link and static presence fallback on Pulse home",()=>{
 assert.ok(home.includes('id="novaStaticPresence"'));
 assert.ok(home.includes("Nova chat is not open yet — resident dispatch is OFF"));
 assert.ok(home.includes('href="/pulse/guide.html#nova"'));
});
test("Connect signed-out copy describes DMs/calls with guide link",()=>{
 assert.ok(connect.includes("Pulse Connect is private member DMs and calls inside Pulse"));
 assert.ok(connect.includes('href="/pulse/guide.html"'));
 assert.ok(connect.includes('<h2 id="pulseMemberInboxHeading">Pulse Connect</h2>'));
});
test("My Pulse static Nova status, headings untouched",()=>{
 assert.ok(myPulse.includes('id="novaStaticStatus"'));
 assert.ok(myPulse.includes("Nova guides are live."));
 assert.ok(myPulse.includes("Nova chat is not open yet and resident dispatch is OFF"));
 assert.ok(myPulse.includes('href="/pulse/guide.html#nova"'));
 assert.equal((myPulse.match(/<h1[\s>]/g)||[]).length,1);
});
test("Guide heading markup and pricing link wording",()=>{
 assert.ok(!guide.includes("<summary><h2>"));
 assert.ok(!guide.includes("**##"));
 assert.ok(guide.includes("details.panel>summary{"));
 assert.ok(guide.includes("the NBL pricing page for Beans offers"));
 assert.ok(guide.includes("not a Pulse or Nova price list"));
 assert.ok(guide.includes('href="/pricing.html"'));
});
test("Bring It To Life gated: dispatch OFF, back links, consent/likeness/music/credits",()=>{
 assert.ok(bitl.includes("Resident dispatch is OFF"));
 assert.ok((bitl.match(/Back to My Pulse/g)||[]).length>=2);
 for(const s of ["documented consent","likeness","music rights","Credits are coming, not for sale yet","no provider call"])
  assert.ok(bitl.includes(s),s);
 assert.ok(!/fetch\(|XMLHttpRequest/.test(bitl));
});
test("Nova Moment one H1 and capitalized sentence",()=>{
 assert.equal((moment.match(/<h1[\s>]/g)||[]).length,1);
 assert.ok(moment.includes("<h1>Nova Moment is not live yet</h1>"));
 assert.ok(moment.includes("Nothing ever auto-posts."));
 assert.ok(!moment.includes(" nothing ever auto-posts"));
});
test("publish.html gated copy matches guide",()=>{
 assert.ok(publish.includes("External posting is gated, not automatic"));
 assert.ok(publish.includes("nothing posts without your exact tap"));
 assert.ok(publish.includes('href="/pulse/guide.html#meta"'));
 assert.ok(guide.includes("external automatic publishing"));
});
