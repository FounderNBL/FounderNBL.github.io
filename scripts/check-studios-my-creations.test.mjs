import test from "node:test";import assert from "node:assert/strict";import {creationRequest,outputLink,displayBalance,historyFocusId,outputActions,mount} from "../studio/my-creations.mjs";
test("history calls only existing wallet and recovery, not generation",async()=>{let n=0;const f=async(url,req)=>{n++;assert.match(url,/nbl-studios$/);assert.equal(req.headers.authorization,"Bearer test");assert.deepEqual(JSON.parse(req.body),{offset:0,action:"my_creations"});return new Response(JSON.stringify({ok:true,jobs:[]}));};await creationRequest("test","my_creations",{offset:0},f);await assert.rejects(creationRequest("test","google_generate",{},f));await assert.rejects(creationRequest("","wallet",{},f));assert.equal(n,1);});
test("private Google output validation and honest balance",()=>{const job={modelKey:"google_veo_lite"};assert.match(outputLink(job,"https://tvypdakofcrlvnwporhh.supabase.co/storage/v1/object/sign/nbl-studios-google-private/video.mp4?token=x"),/^https:/);for(const u of ["https://example.com/video","javascript:alert(1)","https://tvypdakofcrlvnwporhh.supabase.co/storage/v1/object/public/nbl-studios-google-private/video.mp4"])assert.throws(()=>outputLink(job,u));assert.equal(displayBalance({balanceCredits:0}),"0");assert.equal(displayBalance({}),"Unavailable");assert.equal(displayBalance({balanceCredits:12}),"12");});
test("a gallery deep link only parses one UUID and never becomes a storage URL",()=>{
 const id="a532c571-2b67-42c1-96af-186ceada26a3";
 assert.equal(historyFocusId("?job="+id.toUpperCase()),id);
 for(const s of ["","?job=https://example.com","?job="+id+"&job="+id,"?job=../video.mp4"])assert.equal(historyFocusId(s),null);
});
test("gallery playback and private download use the same existing signed object",()=>{
 const job={modelKey:"google_veo_lite",kind:"video"};
 const url="https://tvypdakofcrlvnwporhh.supabase.co/storage/v1/object/sign/nbl-studios-google-private/video.mp4?token=opaque";
 const links=outputActions(job,url);
 assert.equal(links.playback,url);
 const download=new URL(links.download);
 assert.equal(download.pathname,new URL(url).pathname);
 assert.equal(download.searchParams.get("token"),"opaque");
 assert.equal(download.searchParams.get("download"),"nbl-studios-video.mp4");
 assert.throws(()=>outputActions(job,url.replace("?token=opaque","")));
 assert.throws(()=>outputActions(job,url+"&token=another"));
 assert.throws(()=>outputActions(job,url.replace("/sign/","/public/")));
 assert.throws(()=>outputActions({modelKey:"runway",kind:"video"},"https://example.com/video"));
});


class HistoryElement{
 constructor(tag){this.tagName=tag.toUpperCase();this.children=[];this.listeners={};this.hidden=false;this.disabled=false;this.textContent="";}
 append(...nodes){this.children.push(...nodes)}
 replaceChildren(...nodes){this.children=nodes}
 querySelectorAll(){return []}
 addEventListener(name,fn){this.listeners[name]=fn}
 setAttribute(){}
 focus(){this.focused=true}
}
const historyJob=(i)=>({taskId:"12345678-1234-4234-8234-"+String(i).padStart(12,"0"),modelKey:"runway_fixture",kind:"video",status:"succeeded"});
const historyFixture=()=>{
 const target=historyJob(24),first=Array.from({length:24},(_,i)=>historyJob(i)),requests=[],ids=["creationList","creationBalance","creationAccount","creationStatus","creationRefresh","creationMore","creationSign"],nodes=Object.fromEntries(ids.map(id=>[id,new HistoryElement("div")]));
 const clerk={isSignedIn:true,session:{},user:{id:"owner-a"},addListener(fn){this.onAccount=fn}};
 const old={document:globalThis.document,window:globalThis.window,fetch:globalThis.fetch};
 globalThis.document={getElementById:id=>nodes[id],createElement:t=>new HistoryElement(t)};
 globalThis.window={location:{search:"?job="+target.taskId},NBLAccountBridge:{getClerk:async()=>clerk,getToken:async()=>clerk.user.id}};
 const respond=data=>new Response(JSON.stringify({ok:true,...data}),{headers:{"content-type":"application/json"}});
 globalThis.fetch=async(url,req)=>{
   assert.match(url,/nbl-studios$/);const body=JSON.parse(req.body),actor=req.headers.authorization.slice(7);requests.push({actor,body});
   if(body.action==="wallet")return respond({wallet:{balanceCredits:0}});
   assert.equal(body.action,"my_creations");
   if(actor==="owner-b")return respond({jobs:[historyJob(90)],nextOffset:null,focusJob:null});
   if(body.offset===24)return respond({jobs:[target],nextOffset:null});
   return respond({jobs:first,nextOffset:24,focusJob:body.focusTaskId===target.taskId?target:null});
 };
 return {target,first,nodes,requests,clerk,restore(){Object.assign(globalThis,old)}};
};
test("older deep-linked creation renders and focuses once without provider polling or duplicate on later page",async()=>{
 const f=historyFixture();
 try{
  await mount();
  assert.equal(f.nodes.creationList.children.length,25);
  assert.equal(f.nodes.creationList.children.filter(x=>x.focused).length,1);
  assert.deepEqual(f.requests.find(x=>x.body.action==="my_creations").body,{offset:0,focusTaskId:f.target.taskId,action:"my_creations"});
  f.nodes.creationMore.listeners.click();await new Promise(setImmediate);
  assert.equal(f.nodes.creationList.children.length,25);assert.equal(f.nodes.creationMore.hidden,true);
  assert.deepEqual(f.requests.map(x=>x.body.action).sort(),["my_creations","my_creations","wallet"]);
 }finally{f.restore()}
});
test("switching account clears the previous focused creation and does not display a missing target",async()=>{
 const f=historyFixture();
 try{
  await mount();assert.equal(f.nodes.creationList.children.length,25);
  f.clerk.user={id:"owner-b"};f.clerk.onAccount();await new Promise(setImmediate);
  assert.equal(f.nodes.creationList.children.length,1);assert.equal(f.nodes.creationList.children.some(x=>x.focused),false);
  assert.match(f.nodes.creationStatus.textContent,/not found for this account/);
  assert.ok(f.requests.every(x=>["wallet","my_creations"].includes(x.body.action)));
 }finally{f.restore()}
});
test("late previous-account focus response cannot render after the new sign-in",async()=>{
 const f=historyFixture();const realFetch=globalThis.fetch;let release,requested;const started=new Promise(r=>requested=r);
 globalThis.fetch=async(url,req)=>{
  const body=JSON.parse(req.body);
  if(req.headers.authorization==="Bearer owner-a"&&body.action==="my_creations"){
   const waiting=new Promise(r=>release=r);requested();await waiting;
  }
  return realFetch(url,req);
 };
 try{
  const pending=mount();await started;
  f.clerk.user={id:"owner-b"};f.clerk.onAccount();await new Promise(setImmediate);release();await pending;
  assert.equal(f.nodes.creationList.children.length,1);
  assert.equal(f.nodes.creationList.children.some(x=>x.focused),false);
  assert.match(f.nodes.creationStatus.textContent,/not found for this account/);
 }finally{release?.();f.restore()}
});

test("My Videos requests only owner video jobs and rejects wrong media",async()=>{
 const f=historyFixture();globalThis.window.location.search="?kind=video";
 globalThis.fetch=async(url,req)=>{const body=JSON.parse(req.body);if(body.action==="wallet")return new Response(JSON.stringify({ok:true,wallet:{balanceCredits:0}}));assert.deepEqual(body,{offset:0,kind:"video",action:"my_creations"});return new Response(JSON.stringify({ok:true,kindFilter:"video",jobs:[historyJob(0),{...historyJob(1),kind:"audio"}],nextOffset:null}));};
 try{await mount();assert.equal(f.nodes.creationList.children.length,1)}finally{f.restore()}
});
test("filter does not pretend to work against an older backend",async()=>{const f=historyFixture();globalThis.window.location.search="?kind=video";try{await mount();assert.equal(f.nodes.creationList.children.length,0);assert.match(f.nodes.creationStatus.textContent,/not released yet/)}finally{f.restore()}});
