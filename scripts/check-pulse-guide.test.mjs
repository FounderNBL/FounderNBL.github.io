import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const guide=readFileSync(new URL("../pulse/guide.html",import.meta.url),"utf8");
const pulse=readFileSync(new URL("../pulse/index.html",import.meta.url),"utf8");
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
 "Nova is being built on Meta AI models, while Beans stays on OpenAI",
 "disclosed here and in the Privacy Policy",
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
