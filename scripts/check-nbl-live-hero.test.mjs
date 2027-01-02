import {readFileSync} from "node:fs";
import assert from "node:assert/strict";
import {createHash} from "node:crypto";
import {test} from "node:test";
import vm from "node:vm";
const html=readFileSync(new URL("../index.html",import.meta.url),"utf8");
const script=readFileSync(new URL("../assets/js/nbl-live-hero.js",import.meta.url),"utf8");
test("approved still, same-size overlay, exact original clip, no autoplay/preload",()=>{
  assert.match(html,/<img class="hero-media" id="heroMedia" src="assets\/site\/homepage\/nbl-night-campus-unreasonable-doubts.png\?v=c6121393"[^>]*width="1672" height="941"/);
  assert.match(html,/<video data-nbl-hero-video playsinline preload="none" hidden aria-hidden="true"><\/video>/);
  assert.match(html,/data-video="https:\/\/raw\.githubusercontent\.com\/FounderNBL\/FounderNBL\.github\.io\/71bc6c160070654e50efe8a948f169698a92d66a\/assets\/site\/homepage\/nbl-home-hero-5cd8b\.mp4" hidden/);
  assert.match(html,/video:not\(\[data-nbl-commercial\]\):not\(\.nbl-cover-toggle video\):not\(\[data-nbl-hero-video\]\)/);
  assert.match(html,/\.nbl-hero-toggle video\{position:absolute;inset:0;width:100%;height:100%;object-fit:contain/);
  assert.equal(createHash("sha256").update(readFileSync(new URL("../assets/site/homepage/nbl-home-hero-5cd8b.mp4",import.meta.url))).digest("hex"),"b01d702b90cb22b93487a3227209e0e502a2d994f1cb83ff7bf76e68ae370d6e");
});
function fixture(){
  const target=(props={})=>({...props,events:{},addEventListener(n,f){this.events[n]=f},fire(n,e={}){this.events[n]?.(e)},setAttribute(n,v){this[n]=v}});
  let playCount=0, pending=[];
  const video=target({hidden:true,paused:true,play(){playCount++;this.paused=false;return new Promise((resolve,reject)=>pending.push({resolve,reject}))},pause(){this.paused=true},removeAttribute(k){delete this[k]},load(){}});
  const hint={textContent:""};
  const button=target({hidden:true,dataset:{video:"/assets/site/homepage/nbl-home-hero-5cd8b.mp4"},querySelector(){return hint}});
  const frame={querySelector(){return video},contains(t){return t===button}};
  const document=target({hidden:false,documentElement:{lang:"en"},getElementById(id){return id==="nblHeroFrame"?frame:button}});
  const window=target();
  vm.runInNewContext(script,{document,window});
  return {button,video,hint,document,window,pending,get playCount(){return playCount}};
}
const tick=()=>new Promise(resolve=>setImmediate(resolve));
test("only explicit click triggers video; stop restores still, stale play ignored",async()=>{
 const f=fixture();assert.equal(f.playCount,0);assert.equal(f.video.src,undefined);assert.equal(f.button.hidden,false);
 f.button.fire("click");assert.equal(f.playCount,1);assert.equal(f.video.hidden,true);
 f.pending[0].resolve();await tick();assert.equal(f.video.hidden,false);assert.equal(f.button["aria-pressed"],"true");
 f.button.fire("click");assert.equal(f.video.hidden,true);assert.equal(f.video.src,undefined);assert.equal(f.video.paused,true);
 f.button.fire("click");f.button.fire("click");f.pending[1].resolve();await tick();assert.equal(f.video.hidden,true);assert.equal(f.button["aria-pressed"],"false");
});
test("end, Escape, pagehide and outside click stop; failure retry and localization",async()=>{
 const f=fixture();
 for(const stop of [()=>f.video.fire("ended"),()=>f.document.fire("keydown",{key:"Escape"}),()=>f.window.fire("pagehide"),()=>f.document.fire("click",{target:{}}),()=>{f.document.hidden=true;f.document.fire("visibilitychange");f.document.hidden=false}]){
   f.button.fire("click");f.pending.at(-1).resolve();await tick();assert.equal(f.video.hidden,false);stop();assert.equal(f.video.hidden,true);assert.equal(f.video.src,undefined);
 }
 f.button.fire("click");f.pending.at(-1).reject(new Error("codec"));await tick();assert.match(f.hint.textContent,/retry/);assert.equal(f.video.hidden,true);
 f.document.documentElement.lang="es";f.document.fire("nbl:languagechange");assert.match(f.hint.textContent,/reintentar/);
 f.button.fire("click");f.video.fire("error");assert.equal(f.video.hidden,true);assert.equal(f.video.src,undefined);
});


test("one bottom Beans invitation with exact voiced commercial and no automatic playback",()=>{
 const beta=html.match(/<section class="nbl-android-beta" id="android-beta"[\s\S]*?<\/section>/g);
 assert.equal(beta?.length,1);
 assert.ok(html.indexOf(beta[0])>html.indexOf('id="live-covers"'));
 assert.ok(html.indexOf(beta[0])<html.indexOf('</main>'));
 assert.match(beta[0],/<video data-nbl-commercial controls playsinline preload="none"/);
 assert.ok(!/<video[^>]*\bautoplay\b/.test(beta[0]));
 assert.ok(beta[0].includes('https://raw.githubusercontent.com/FounderNBL/FounderNBL.github.io/9558c4d1375f86bc8642e1939abd7e6f10b74b57/assets/site/homepage/nbl-beans-commercial-clean.mp4'));
 assert.ok(beta[0].includes('Request a beta invite')&&beta[0].includes('play.google.com/apps/testing/org.newbeansland.nblchat'));
 assert.match(readFileSync(new URL("../nbl-world-header.js",import.meta.url),"utf8"),/if\(room.key==="home"&&!document.querySelector\("\.nbl-beta-signup"\)&&!document.querySelector\("#android-beta"\)\)/);
 assert.equal(createHash("sha256").update(readFileSync(new URL("../assets/site/homepage/nbl-beans-commercial-clean.mp4",import.meta.url))).digest("hex"),"3848db8756f6eccac81dbce19f58cd672fdf0bfada0c86bb3b626155c1375a7f");
});
