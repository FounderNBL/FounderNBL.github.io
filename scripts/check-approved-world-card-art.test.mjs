import { test } from "node:test";
import assert from "node:assert/strict";
import { readFileSync, existsSync } from "node:fs";
import { createHash } from "node:crypto";
const source=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const approved=[
 ["NBL_Community_Affairs_World_Card_1448x1086.png","2c2fe76b","https://nblworld.com/#community-affairs"],
 ["NBL_Books_World_Card_1448x1086.png","4f7c416a","books.html"],
 ["NBL_Clothing_Co_World_Card_1448x1086.png","2779a453","clothing.html"],
 ["NBL_Music_Productions%20(1).png","32e2b3ba","studio/"],
 ["NBL_Studios_World_Card_1448x1086.png","d1bce7a9","studios.html"],
 ["About_NBLWorld_Card.png","fcfba2cd","about.html"],
 ["assets/site/homepage/nbl-account-center-world-card.png","9dc496bf","customer-bank.html"],
 ["NBL_Kidz_Worldcard.png","c0964f97","https://kidz.newbeansland.org/"],
 ["assets/site/homepage/nbl-school-world-card.png","28a12075","https://nblschool.com/"]
];
test("exact uploaded assets survive and browser references are cache refreshed",()=>{
 for(const [name,tag,href] of approved){
  assert.ok(existsSync(new URL("../"+decodeURIComponent(name),import.meta.url)),name+" source asset missing");
  assert.ok(source.includes('src="'+(tag?name+'?v='+tag:'/'+name)+'"'),name+" production reference incorrect");
  assert.ok(source.includes('href="'+href+'"'),href+" was changed");
 }
});
test("all nine World Cards have equal 4:3 frames and uncropped artwork",()=>{
 const grid=source.slice(source.indexOf('<div class="world-grid">'),source.indexOf('</div></section>',source.indexOf('<div class="world-grid">')));
 const cards=[...grid.matchAll(/<a class="world-card official-art reveal" href="([^"]+)" style="--nbl-world-card-art:url\('([^']+)'\)"><div class="media"><img src="([^"]+)"/g)];
 assert.equal(cards.length,9,"all nine active cards must use the same background-fill/foreground-art system");
 for(const [,href,background,foreground] of cards){
  assert.equal(background,foreground,"soft backdrop must use the SAME Founder-approved image as the visible cover for "+href);
  assert.ok(href,"Each card must remain clickable");
 }
 assert.match(source,/\.world-card\.official-art\{aspect-ratio:4\/3;/,"All nine cards must be equal 4:3 frames");
 assert.match(source,/grid-auto-rows:1fr;align-items:stretch/,"Grid must keep equal row heights");
 assert.match(source,/\.world-card\.official-art \.media::before\{/,"Letterbox fill must use a background layer");
 assert.match(source,/background-image:var\(--nbl-world-card-art\)/,"Letterbox fill must reuse original art, never a replacement image");
 assert.match(source,/object-fit:contain;object-position:center;background:transparent/,"Other World cards must preserve uncropped artwork");
 assert.doesNotMatch(source,/\.world-grid \.world-card\.official-art\[href="books\.html"\] \.media img\{/,"No card-specific crop");
 assert.match(source,/\.world-card\.official-art \.card-body\{/,"Original approved art includes its titles; duplicate overlays stay hidden");
 assert.match(source,/\.world-card\.official-art::after\{display:none\}/);
 assert.match(source,/\.world-card\.official-art:focus-visible\{/);
 assert.match(source,/@media\(max-width:520px\)\{\.world-card\.official-art\{width:100%;max-width:520px/,"Mobile cards should use the available width");
});
test("Founder's nine homepage destinations preserve the approved order with University last",()=>{
 const grid=source.slice(source.indexOf('<div class="world-grid">'),source.indexOf('</div></section>',source.indexOf('<div class="world-grid">')));
 const names=["NBL Community Affairs","NBL Clothing Co.","NBL Books","NBL Music Productions","NBL Studios","About New Beansland","NBL Account Center","NBL Kidz","NBL Unreasonable Doubts: Professor Grey’s Hall of Enlightenment"];
 const actual=grid.split('<h3>').slice(1).map(part=>part.split('</h3>')[0]);
 assert.deepEqual(actual,names,"no extra homepage destinations or reordered cards");
 assert.ok(!grid.includes("The City"),"The City belongs inside Stories, not as a homepage card");
 assert.ok(grid.includes('src="assets/site/homepage/nbl-school-world-card.png?v=28a12075"'),"University must use the approved size; its destination and hold stay unchanged");
 assert.match(grid,/class="world-card official-art reveal" href="https:\/\/nblschool\.com\/"/,"University full artwork must not be cropped");
 assert.ok(source.includes("object-fit:contain;object-position:center;background:transparent"),"Official art must scale without cropping");
 assert.ok(source.includes("@media(max-width:520px){.world-card.official-art{width:100%;max-width:520px"),"Mobile cards need full-width frames");
 assert.ok(grid.includes('href="studios.html"'),"Studios goes to its video-production page, not the music studio");
 assert.ok(grid.includes('href="studio/"'),"Music remains a separate free showcase");
 assert.ok(source.includes('.world-grid{display:grid;grid-template-columns:repeat(3,minmax(0,1fr))'),"desktop grid must be three columns for the 3-by-2 cards");
 assert.ok(!grid.includes('href="games.html"'),"held Games destination must be absent from homepage");
 assert.doesNotMatch(grid,/Founder’s Office is open/,"homepage must not claim any NBL game is open");
});

test("deferred portal and legacy commercial scripts may NOT overwrite official art after HTML load",()=>{
 const portal=readFileSync(new URL("../nbl-portal.js",import.meta.url),"utf8");
 const commercial=readFileSync(new URL("../nbl-commercial.js",import.meta.url),"utf8");
 assert.match(portal,/if\(card\.classList\.contains\('official-art'\)\) return;/);
 assert.match(commercial,/if\(card\.classList\.contains\('official-art'\)\) return;/);
 assert.match(commercial,/!grid\.querySelector\('\.world-card\.official-art\[href="clothing\.html"\]'\)/);
 assert.match(commercial,/if\(doorGrid&&!doorGrid\.querySelector\('\.world-card\.official-art'\)\)/);
 assert.ok(source.includes('/nbl-portal.js?v=20261011-world-cards-safe'),"homepage must fetch corrected script, not stale cached portal");
});

test("Founder-approved Pulse replaces homepage company spotlight while standalone company profile stays intact",()=>{
 const viewer=readFileSync(new URL("../company-profile.html",import.meta.url),"utf8");
 const art="NBL_Corporate_Profile_2026.png";
 assert.ok(existsSync(new URL("../"+art,import.meta.url)),"company-profile artwork must remain safely archived");
 assert.ok(!source.includes('id="nbl-company-profile"'),"old business PDF/photo spotlight must not appear on homepage");
 assert.ok(!source.includes('href="company-profile.html"'),"remove old homepage business profile entry");
 assert.ok(source.includes('id="nbl-pulse-door"'),"Pulse replaces only the old spotlight");
 assert.ok(source.includes('href="/pulse/"'),"Pulse world card must open the separate social destination");
 assert.ok(source.includes('src="/NBL_Pulse_Worldcard.png"'),"Pulse must display the exact Founder-approved World-card PNG");
 assert.ok(viewer.includes('src="/'+art+'"'),"standalone one-page company profile still displays");
 assert.ok(viewer.includes('class="profile-art"'));
 assert.ok(viewer.includes(".profile-art::after"));
 assert.ok(!viewer.includes("<iframe"));
 assert.ok(!viewer.includes("<button"));
 assert.ok(!viewer.includes("download>"));
 assert.ok(!viewer.includes("NBL_Company_Profile_Page2_World_Team_Updated.pdf"));
});

test("Pulse fits the screen without cropping artwork or touching the six original world cards",()=>{
 const door=source.slice(source.indexOf('<section class="pulse-world-door"'),source.indexOf('</section>',source.indexOf('<section class="pulse-world-door"'))+10);
 assert.match(door,/class="social-door-grid"/);
 assert.match(door,/href="\/pulse\/"/);
 assert.doesNotMatch(door,/href="\/messenger\/"/);
 assert.match(source,/\.pulse-world-door \.social-door-grid\{[\s\S]*?grid-template-columns:minmax\(0,1fr\)/);
 assert.match(source,/\.pulse-world-door \.social-door-grid \.world-card\{[\s\S]*?min-width:0;width:100%;max-width:none/);
 assert.match(source,/\.pulse-world-door \.social-door-grid \.world-card \.media\{[\s\S]*?aspect-ratio:4\/3/);
 assert.match(source,/\.pulse-world-door \.social-door-grid \.world-card \.media img,[\s\S]*?object-fit:contain;object-position:center/);
 assert.match(source,/@media\(max-width:760px\)\{[\s\S]*?\.pulse-world-door \.social-door-grid\{grid-template-columns:1fr/);
 assert.match(source,/\.pulse-world-door \.social-door-grid \.world-card \.card-body\{[\s\S]*?min-height:0;height:auto/);
});

const replacementHashes = {
  "NBL_Community_Affairs_World_Card_1448x1086.png": "2c2fe76be06975eeb92b3382faf0008324319624",
  "NBL_Books_World_Card_1448x1086.png": "4f7c416a9e0d6926e5591430a5c46554d8c0ae47",
  "NBL_Clothing_Co_World_Card_1448x1086.png": "2779a453bdb741351bcee21e7174ca5dd6a3d3e0",
  "NBL_Studios_World_Card_1448x1086.png": "d1bce7a988237227d2d6b13b5af5b6ba18f6054f",
  "assets/site/homepage/nbl-school-world-card.png": "28a1207520679cc910097d2a16aac60948984871",
  "assets/site/homepage/nbl-account-center-world-card.png": "9dc496bf6f850e63937a71543994282fe0a74246",
};
test("approved grid artwork is full 4:3; active files match the reviewed exact artwork",()=>{
 for (const [name,tag] of approved) {
  const b=readFileSync(new URL("../"+decodeURIComponent(name),import.meta.url));
  assert.equal(b.subarray(0,8).toString("hex"),"89504e470d0a1a0a",name);
  assert.equal(b.subarray(12,16).toString(),"IHDR",name);
  const width=b.readUInt32BE(16),height=b.readUInt32BE(20);
  assert.equal(width*3,height*4,name+" must exactly fit the 4:3 card");
  if (!Object.hasOwn(replacementHashes,name)) continue;
  assert.deepEqual([width,height],[1448,1086]);
  const sha=createHash("sha1").update("blob "+b.length+"\0").update(b).digest("hex");
  assert.equal(sha,replacementHashes[name],name+" must match the reviewed artwork");
  assert.equal(tag,sha.slice(0,8));
 }
});

test("Kidz uses Founder uploaded learning artwork, preserving original in repository",()=>{
 assert.ok(existsSync(new URL("../NBL_Kidz_World_Card.png",import.meta.url)));
 assert.ok(!source.includes("NBL_Kidz_World_Card.png"));
 assert.match(source,/href="https:\/\/kidz\.newbeansland\.org\/" style="--nbl-world-card-art:url\('NBL_Kidz_Worldcard\.png\?v=c0964f97'\)"><div class="media"><img src="NBL_Kidz_Worldcard\.png\?v=c0964f97"/);
 const image=readFileSync(new URL("../NBL_Kidz_Worldcard.png",import.meta.url));
 assert.equal(createHash("sha1").update("blob "+image.length+"\0").update(image).digest("hex"),"c0964f97acfc7eb2dc47db58f182ffadc08f6a83");
 assert.equal(image.readUInt32BE(16)*3,image.readUInt32BE(20)*4);
});
