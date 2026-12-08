import assert from "node:assert/strict";import test from "node:test";import {readFileSync} from "node:fs";import {createHash} from "node:crypto";const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("NBL Kids free room has no account, checkout, external scripts or adult navigation",()=>{const h=read("kids-learn.html"),j=read("kids-learn.js");assert.match(h,/Free, no sign-in needed/);assert.match(h,/not available in this room yet/);assert.doesNotMatch(h,/<iframe|<form|<script[^>]*src="https?:|nbl-world-header|pulse\//i);assert.doesNotMatch(j,/fetch\(|localStorage|sessionStorage|XMLHttpRequest|document\.cookie/);assert.match(read("nbl-kids.html"),/href="\/kids-learn\.html"/);assert.match(read("customer-bank.html"),/Family management/);});
test("14 days per K–2 grade and interactive coloring",()=>{const j=read("kids-learn.js");const data=JSON.parse(j.match(/const lessons = (.*);/)[1]);for(const g of ["K","1","2"]){assert.equal(data[g].length,14);assert.ok(data[g].every(x=>x.length===2&&x.every(Boolean)));}assert.match(j,/shape\.addEventListener\("click",paint\)/);assert.match(j,/keydown/);assert.match(j,/window\.print\(\)/);});

test("three full grade lessons and expanded art room",()=>{const j=read("kids-learn.js"),h=read("kids-learn.html");for(const title of ["Ducks at the park","Pigeons on the plaza","The city bird count"])assert.ok(j.includes(title));for(const id of ["reading-lab","math-lab","write-lab","color"])assert.ok(h.includes('id="'+id+'"'));for(const drawing of ["duck","pigeon","numbers"])assert.ok(j.includes("shapes."+drawing+"="));});

test("existing homepage card still opens the correct classroom using the approved image",()=>{
 const h=read("index.html"), a=[...h.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/gi)].map(m=>m[0]).filter(x=>/NBL Kidz official world card/.test(x));
 assert.equal(a.length,1);assert.match(a[0],/href="kids-learn\.html"/);
 assert.match(a[0],/NBL_Kidz_Worldcard\.png\?v=c0964f97/);
});
test("independent family coloring and workbook are local, constrained and present",()=>{
 const h=read("kids-learn.html"), fam=read("kidz-family-coloring.js");
 assert.match(h,/connect-src 'none'/);assert.match(h,/kidz-family-coloring\.[0-9a-f]{8}\.js/);
 assert.match(h,/value="family"/);assert.doesNotMatch(fam,/fetch\(|localStorage|sessionStorage|XMLHttpRequest|document\.cookie/);
 const pdf=readFileSync(new URL("../assets/city-animal-explorers.pdf",import.meta.url));
 assert.equal(pdf.subarray(0,5).toString(),"%PDF-");
 for(const p of ["assets/nbl-kidz-crayon-logo.png","assets/nbl-kidz-family-coloring.png"]){
   assert.equal(readFileSync(new URL("../"+p,import.meta.url)).subarray(1,4).toString(),"PNG");
 }
});


test("classroom assets use pathname fingerprints matching preserved originals",()=>{
 const h=read("kids-learn.html");
 for(const [name,type] of [["kids-learn","css"],["kids-learn","js"],["kidz-family-coloring","js"]]){
   const bytes=readFileSync(new URL("../"+name+"."+type,import.meta.url));
   const digest=createHash("sha256").update(bytes).digest("hex").slice(0,8);
   const path=name+"."+digest+"."+type;
   assert.ok(h.includes('"'+path+'"'),"classroom must request "+path);
   assert.deepEqual(readFileSync(new URL("../"+path,import.meta.url)),bytes);
 }
 assert.doesNotMatch(h,/(?:src|href)="(?:kids-learn|kidz-family-coloring)\.(?:js|css)(?:[?"])/);
});
