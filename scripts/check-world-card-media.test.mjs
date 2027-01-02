import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { test } from 'node:test';
const read=p=>readFileSync(new URL('../'+p,import.meta.url),'utf8');
const base='https://raw.githubusercontent.com/FounderNBL/FounderNBL.github.io/775fd10112e9b902ab2be1efedcd74683a4dbac8/';
const clothing='https://raw.githubusercontent.com/FounderNBL/FounderNBL.github.io/69fefeefff0375661748776d226fcdce25435ec2/Identity%20isn%27t%20something%20you%20wear.mp4';
test('three cover controls route to the exact original public media; still lazy',()=>{
 const html=read('index.html');
 for(const p of ['assets/books/people-zoo/live-cover.mp4','doctor-rocketship-live-cover.mp4','doc-rock-islamic-digital.mp4'])assert.ok(html.includes(`data-video="${base+p}"`));
 assert.equal((html.match(/<video muted loop playsinline preload="none" hidden aria-hidden="true"><\/video>/g)||[]).length,3);
});
test('all clothing players and legacy source overrides use the same existing pinned commercial',()=>{
 for(const p of ['clothing.html','stories.html','studios.html','nbl-portal.js','nbl-commercial.js'])assert.ok(read(p).includes(clothing),p);
});
test('Doctor trailer uses the original, reports playing only on playback and retains Skip',()=>{
 const html=read('doctor-rocketship-entry.html');
 assert.ok(html.includes(`src="${base}assets/books/doctor-rocketship/standard-trailer.mp4"`));
 assert.ok(html.includes('status.textContent="Loading trailer..."'));
 assert.ok(html.includes('trailer.addEventListener("playing"'));
 assert.ok(html.includes('trailer.querySelector("source")?.addEventListener("error",trailerError)'));
 assert.ok(html.includes('skipTrailer.addEventListener("click",showAfterTrailer)'));
});
