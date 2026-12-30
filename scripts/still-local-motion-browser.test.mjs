import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {describeLocalMotionPlan} from "../studio/still-local-motion-plan.mjs";
import {motionSceneAt,drawMotionFrame,chooseMotionMime,motionBrowserSupported} from "../studio/still-local-motion-browser.mjs";
const scene=(kind="title",seconds=2)=>({kind,seconds,title:"NBL",caption:"Original motion"});
const plan={version:1,format:"9:16",palette:"community",scenes:[scene(),scene("steps",3)]};
test("shared plan bounds, no external resource or executable fields",()=>{
 const d=describeLocalMotionPlan(plan);assert.deepEqual([d.width,d.height,d.fps,d.seconds,d.frames,d.audio,d.providerRequests],[540,960,24,5,120,false,0]);
 for(const p of [{...plan,provider:"paid"},{...plan,scenes:[{...scene(),url:"https://example.com"}]},{...plan,scenes:Array(4).fill(scene("title",8))},{...plan,scenes:[scene("bad")]}])assert.throws(()=>describeLocalMotionPlan(p));
 assert.deepEqual(motionSceneAt(d.plan,2),{scene:d.plan.scenes[1],t:0});assert.equal(motionSceneAt(d.plan,999).t,3)
});
test("all six shapes render with text, no remote assets",()=>{const calls=[];const c=new Proxy({measureText:v=>({width:v.length*7})},{get(t,k){if(k in t)return t[k];return (...args)=>calls.push([k,...args])}});const canvas={width:1,height:1,getContext:()=>c};
 for(const kind of ["title","neighborhood","steps","lesson","storybook","closing"]){const d=describeLocalMotionPlan({...plan,scenes:[scene(kind)]});drawMotionFrame(canvas,d,1.5)}
 assert.deepEqual([canvas.width,canvas.height],[540,960]);assert.ok(calls.some(([k])=>k==="fillText"));assert.ok(calls.some(([k])=>k==="arc"));
});
test("codec detection fails closed; no server or billing path",()=>{
 assert.equal(chooseMotionMime({isTypeSupported:s=>s==="video/mp4"}),"video/mp4");assert.equal(chooseMotionMime({isTypeSupported:()=>false}),"");assert.equal(motionBrowserSupported({}),false);
 const source=["still-local-motion-browser.mjs","still-local-motion-ui.mjs"].map(p=>readFileSync(new URL("../studio/"+p,import.meta.url),"utf8")).join("\n");
 assert.doesNotMatch(source,/\bfetch\s*\(|XMLHttpRequest|WebSocket|\.innerHTML\s*=|\beval\s*\(/);assert.match(source,/captureStream\(d\.fps\)/);assert.match(source,/25\*1024\*1024/);assert.match(source,/getTracks\(\).*stop/);
});
