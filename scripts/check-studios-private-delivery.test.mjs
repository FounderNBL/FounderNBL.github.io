import test from "node:test";import assert from "node:assert/strict";import fs from "node:fs";
import {renderOwnedStudioResult,clearGeneratedOutput,fetchOwnedStudioOutput} from "../studio/still-save-generated.mjs";
const id="11111111-1111-4111-8111-111111111111",bytes=new Uint8Array([137,80,78,71,13,10,26,10,1]);
class Element{
 constructor(tag){this.tag=tag;this.children=[];this.handlers={};this.style={};this.isConnected=true;}
 append(...els){this.children.push(...els);}
 replaceChildren(...els){this.children=els;}
 contains(el){return this===el||this.children.some(c=>c.contains(el));}
 querySelectorAll(){return this.children.flatMap(c=>[...(c.tag==="img"||c.tag==="video"?[c]:[]),...c.querySelectorAll()]);}
 setAttribute(){} removeAttribute(k){delete this[k];}
 addEventListener(name,fn){this.handlers[name]=fn;}
}
const response=()=>new Response(bytes,{headers:{"content-type":"image/png","content-length":String(bytes.length)}});
test("owner-only preview uses a local blob and local save does not refetch",async()=>{
 const old=globalThis.document;globalThis.document={createElement:t=>new Element(t)};
 try{
  const root=new Element("main");let calls=0, saved, current=true;
  const r=await renderOwnedStudioResult(root,{taskId:id,kind:"image",getToken:async()=>"fixture",isCurrent:()=>current,fetcher:async(url,opts)=>{calls++;assert.match(url,/nbl-studios$/);assert.deepEqual(JSON.parse(opts.body),{action:"my_creation_download",taskId:id});return response()},saveMedia:async(b)=>{saved=b;}});
  assert.match(r.link.href,/^blob:/);assert.equal(r.media.src,r.link.href);assert.equal(r.link.download,"nbl-studio-"+id+".png");
  await root.children.find(c=>c.tag==="button").handlers.click();assert.equal(calls,1);assert.equal(saved.size,bytes.length);
  assert.equal(await (await fetch(r.link.href)).blob().then(b=>b.size),bytes.length);
  current=false;clearGeneratedOutput(root);assert.equal(root.children.length,0);await assert.rejects(fetch(r.link.href));
 }finally{globalThis.document=old;}
});
test("expired file and account switch do not display stale preview or dispatch",async()=>{
 const old=globalThis.document;globalThis.document={createElement:t=>new Element(t)};
 try{
  const root=new Element("main");let calls=0,current=true;
  const opts={taskId:id,kind:"image",getToken:async()=>"fixture",isCurrent:()=>current,fetcher:async()=>{calls++;return new Response("expired",{status:502})}};
  await assert.rejects(renderOwnedStudioResult(root,opts),/unavailable or expired/);assert.equal(root.children.length,0);
  current=false;await assert.rejects(renderOwnedStudioResult(root,opts),/account changed/);assert.equal(calls,1);
 }finally{globalThis.document=old;}
});
test("three resident views use owner downloads, linked attribution and explicit local-only expiry notice",()=>{
 for(const path of ["studio/creator.js","studio/still-production.js","studio/my-creations.mjs"]){
  const s=fs.readFileSync(new URL("../"+path,import.meta.url),"utf8");assert.match(s,/renderOwnedStudioResult/);assert.match(s,/clearGeneratedOutput/);
 }
 for(const path of ["studio/creator.html","studio/my-creations.html","still.html"]){
  const s=fs.readFileSync(new URL("../"+path,import.meta.url),"utf8");assert.match(s,/https:\/\/runwayml\.com\/[^>]*>Powered by Runway/);assert.match(s,/24–48 hours/);assert.match(s,/not a cloud backup/);assert.match(s,/never regenerates or charges/);
 }
});
