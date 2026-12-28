import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const guide=readFileSync(new URL("../pulse/guide.html",import.meta.url),"utf8");
const pulse=readFileSync(new URL("../pulse/index.html",import.meta.url),"utf8");
const privacy=readFileSync(new URL("../privacy.html",import.meta.url),"utf8");
const terms=readFileSync(new URL("../terms.html",import.meta.url),"utf8");
test("Pulse information and legal guide is public and discoverable",()=>{
 for(const href of [
 'https://newbeansland.org/pulse/guide.html',
 '/privacy.html','/terms.html','/account-deletion.html',
 '/pricing.html','/messenger/','/account.html'
 ]) assert.ok(guide.includes(href),href);
 assert.ok(pulse.includes('href="/pulse/guide.html"'));
 assert.match(guide,/<title>NBL Pulse Guide/);
 assert.ok(guide.includes('Privacy Policy'));
});
test("Pulse guide is accurate about the release boundary and real pricing",()=>{
 for(const phrase of [
 "50 minutes of Pulse Live per UTC calendar month",
 "5 minutes","25 viewers","120 starts per month",
 "Prepaid Beanies/Racks purchases and spending are",
 "not active",
 "Guides and templates are live. Nova chat is not open on the public Pulse surface.",
 "no AI call",
 "save no memory of you",
 "text-only and capped",
 "verified adults (18 and older)",
 "Meta Model API, Muse Ember 1.1 on Standard Services",
 "while Beans stays on OpenAI",
 "in the United States during the initial member rollout",
 "withdraw Nova text permission",
 "store:false",
 "does not mean zero data retention",
 "no automatic top-up",
 "disclosed in the Nova section below and in the Privacy Policy",
 "not for sale",
 "Not yet available:",
 "Facebook Login for an NBL account does not grant posting privileges."
 ])assert.ok(guide.includes(phrase),phrase);
 assert.ok(guide.includes('Facebook Live or Instagram Live'));
 assert.ok(guide.includes('13 and older'));
 assert.ok(!guide.includes('same AI provider family Beans uses today'));
 assert.ok(!guide.includes('sk_live_'));
 assert.ok(!guide.includes('FB_PAGE_ACCESS_TOKEN'));
 assert.ok(!guide.includes('STREAM_API_SECRET'));
});

test("Nova disclosure dates match the December 27, 2026 update",()=>{
 assert.ok(privacy.includes("December 27, 2026 (Nova AI text-pilot disclosure)"));
 assert.ok(terms.includes("Nova AI text-pilot disclosure updated:</strong> December 27, 2026"));
 assert.ok(guide.includes("Last reviewed December 27, 2026"));
});
