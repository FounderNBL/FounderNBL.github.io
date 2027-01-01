import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createHash} from "node:crypto";
const raw=p=>readFileSync(new URL("../"+p,import.meta.url));
const read=p=>raw(p).toString("utf8");
const sha=p=>{let b=raw(p);return createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex")};
const home=read("index.html"),account=read("customer-bank.html"),header=read("nbl-world-header.js"),terms=read("terms.html"),pricing=read("pricing.html"),locale=read("assets/js/nbl-home-language.js");
const names=/Bank of New Beansland|New Beansland(?:™)? University|NBL University|Institute of Unreasonable Doubt/;
const grid=home.split('<div class="world-grid">')[1].split('</div></section>')[0];
const card=(p,w,h,hash)=>{const b=raw(p);assert.equal(b.readUInt32BE(16),w);assert.equal(b.readUInt32BE(20),h);assert.equal(sha(p),hash)};
test("1a homepage brand labels are explicit and old business names absent",()=>{assert.match(grid,/NBL Account Center/);assert.match(grid,/Professor Grey’s Hall of Enlightenment/);assert.doesNotMatch(home,names)});
test("1b both revised card images are 4:3 and bound to reviewed blobs",()=>{card("assets/site/homepage/nbl-account-center-world-card.png",1448,1086,"9dc496bf6f850e63937a71543994282fe0a74246");card("assets/site/homepage/nbl-grey-hall-world-card.png",1448,1086,"60521f7e098639c6e584299bf11d420cb5b63484")});
test("1c revised wide hero is bound to reviewed blob and old hero no longer used",()=>{card("assets/site/homepage/nbl-night-campus-unreasonable-doubts.png",1672,941,"c6121393be1b1e12de052c5def10fc41bf21a911");assert.doesNotMatch(home,/nbl-night-campus-2026.png/)});
test("2a originals retained byte-for-byte",()=>{assert.equal(sha("assets/site/homepage/nbl-bank-world-card.png"),"21514905ecc9a484845836ab3208ca0768200142");assert.equal(sha("NBL_University_World_Card_1448x1086.png"),"25b029c480b93529a9ae881c2f78c90f27b8e537");assert.equal(sha("assets/site/homepage/nbl-night-campus-2026.png"),"d8ca9d5cb78939955bdd12b8d629a4212fa0e716")});
test("2b layout remains nine cards and all 4:3",()=>{assert.equal([...grid.matchAll(/<a class="world-card official-art reveal"/g)].length,9);assert.match(home,/\.world-card\.official-art\{aspect-ratio:4\/3;/)});
test("2c new asset references cache bust on current reviewed digests",()=>{for(const b of ["9dc496bf","60521f7e","c6121393"])assert.ok(home.includes("?v="+b));assert.match(home,/nbl-home-language.js\?v=20261229-campus/)});
test("3a original routes stay linked",()=>{assert.match(grid,/href="customer-bank.html"/);assert.match(grid,/href="https:\/\/nblschool.com\/"/)});
test("3b header route keys preserved; no obsolete card in drawer",()=>{assert.match(header,/key:"university"/);assert.match(header,/key:"bank"/);assert.doesNotMatch(header,/NBL_University_World_Card_1448x1086.png/);assert.match(header,/nbl-grey-hall-world-card.png/)});
test("3c translation and alt text agree",()=>{assert.match(locale,/"Account & Pricing": "Cuenta y precios"/);assert.match(locale,/"Learning": "Aprendizaje"/);assert.doesNotMatch(locale,names);assert.match(home,/alt="NBL Account Center/);assert.match(home,/alt="Professor Grey’s Hall of Enlightenment/)});
test("4a customer account labels clarify internal credit, not bank",()=>{assert.match(account,/My NBL Account Center/);assert.match(account,/not a licensed bank or financial institution/);assert.match(account,/not cash or insured deposits/);assert.match(account,/nbl-account-center-world-card.png/);assert.doesNotMatch(account,names)});
test("4b terms preserve credit restrictions and held purchase",()=>{assert.match(terms,/prepaid, non-transferable NBL service units/);assert.match(terms,/not available for purchase while the feature is held/);assert.match(terms,/No automatic top-up, person-to-person transfer, interest, general cash-out or external exchange/)});
test("4c payment cancellation and ordinary service prices unchanged",()=>{for(const p of ["$24.99/month","$40/month","$100/month"])assert.ok(pricing.includes(p));assert.match(terms,/remain cancellable in NBL Account Center/);assert.match(pricing,/checkout is held/i)});
test("5a public campus access is separate from protected enrollment and payment",()=>{assert.ok(home.includes("Explore the independent campus and free Homeroom at nblschool.com. Authorized learner access is separate."));assert.match(terms,/tuition and general enrollment remain closed/);assert.match(pricing,/Free Homeroom is open/);assert.match(pricing,/Adult Guided Foundation checkout remains held until payment, enrollment and refund protections are verified/);assert.match(pricing,/id="nblu-school-consent" required/);assert.match(pricing,/id="nblu-pay"[^>]*disabled/);assert.match(header,/Public tours do not authorize any payment or course enrollment/)});
test("5b account access and receipt controls not renamed",()=>{for(const id of ["membership-card","vault-view","balances","activity","savings","bank-business"])assert.ok(account.includes('id="'+id+'"'));assert.match(read("bank.html"),/id="company" hidden/)});
test("5c LOCKE and access checks still retain exact entitlement keys",()=>{assert.match(header,/payload\?\.university\?\.allowed===true/);assert.match(header,/data-nbl-billing-plan="beans_university" disabled/);assert.match(header,/data-nbl-billing-plan="foundation_university" disabled/)});
test("gallery uses seven rebranded notes, keeps all four original sheets exact and preserves dimensions",()=>{
 const art=[
 ["05-10",1536,1024,"ff1a87b9542f3f45bf922d700dd6907eaa6aa7bc","ef8c457d2b14f04bda39d643bf6f3c7c6391fea2"],
 ["20-50",1536,1024,"78a9b301f69f4bc39bebb8170b356b2ad5a9fb1c","56ee28ce1cf8426f2a3e69e37eeb666c125117c4"],
 ["100-500",1536,1024,"8ff9e3bd275a05b26127814a05870031d125cc97","0c15395765f0553ca86a5b0b2127f90896a63906"],
 ["1000-family",1920,819,"c5fb85252db209950cc32943682e6eac0471dc2e","1e60828dd746d9a8463122e85bf376822d5f8b3e"]];
 for(const [n,w,h,before,after] of art){const old="assets/bank/beanies-series/"+n+".png",fresh="assets/bank/beanies-series/credits-"+n+".png";card(old,w,h,before);card(fresh,w,h,after);assert.ok(account.includes('src="/'+fresh+'"'));assert.ok(account.includes('href="/'+fresh+'"'));assert.ok(!account.includes('src="/'+old+'"'))}
 assert.match(account,/1 Rack = 100 Beanies\. NBL service credits, not legal tender/);
 assert.match(account,/\$1 USD for 400 NBL service units \(4 Racks\)/);
});

test("approved gift-credit rate and purchase notice match the held Bank UI",()=>{for(const page of [account,terms]){assert.match(page,/TERMS AND CONDITIONS ARE APPLIED TO GIFT CERTIFICATES\/GIFT CARDS/);assert.match(page,/2,000 Beanies/);assert.match(page,/scam/i);assert.doesNotMatch(page,/300 (?:Beanies|NBL service units)|\$0\.75/)}assert.match(account,/Paid top-ups are not available yet/);assert.match(terms,/Paid packs remain unavailable/);});

test("statutory cash-value request remains distinct from ordinary withdrawal and paid top-ups stay held",()=>{for(const page of [account,terms]){assert.match(page,/qualifying remaining balance of less than \$5 may be redeemed for its cash value upon request/);assert.match(page,/limited (?:legal|statutory redemption) right/)}assert.match(terms,/No mandatory consumer right is waived/);assert.match(account,/Paid top-ups are not available yet/);assert.match(terms,/Paid packs remain unavailable/);});
