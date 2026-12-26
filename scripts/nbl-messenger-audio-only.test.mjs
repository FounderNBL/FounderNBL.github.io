// Public Messenger audio-only join smoke test. No network or live call.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const page=readFileSync(new URL("../messenger/call.html",import.meta.url),"utf8");
const script=readFileSync(new URL("../messenger/call.mjs",import.meta.url),"utf8");
test("the existing member-only call has an explicit no-camera join action",()=>{
  assert.match(page,/id="joinAudio" type="button" disabled>Join without camera/);
  assert.match(page,/id="join" type="button" disabled>Join video call/);
  assert.match(script,/async function join\(\{audioOnly=false\}=\{\}\)/);
  assert.match(script,/join\(\{audioOnly:true\}\)/);
  assert.match(script,/const audioIntent=callParams\.get\("outgoing"\)==="1"&&callParams\.get\("mode"\)==="audio"/);
  assert.match(script,/join\(\{audioOnly:audioIntent\}\)/);
  const boot=script.split("async function boot(){")[1].split('$("#join").addEventListener')[0];
  assert.doesNotMatch(boot,/\bjoin\s*\(/,"opening the call page must not begin media capture");
});
test("audio-only path does not request or publish camera access",()=>{
  const start=script.indexOf("let cameraReady=!audioOnly");
  const end=script.indexOf("mediaWarning=",start);
  assert.ok(start>=0&&end>start);
  const code=script.slice(start,end);
  assert.match(code,/if\(audioOnly\)\{try\{await attemptCall\.camera\.disable\(\)/);
  assert.match(code,/catch\{throw Error\("Could not confirm camera is off\. Call not joined\."\);\}/);
  assert.match(code,/else\{try\{await attemptCall\.camera\.enable\(\)/);
  assert.match(code,/await attemptCall\.microphone\.enable\(\)/);
  assert.match(script,/mediaWarning=\(!microphoneReady\|\|\(!audioOnly&&!cameraReady\)\)/);
});
test("both join actions have lifecycle and permission controls",()=>{
  assert.match(script,/joinAudio"\)\.disabled=true/);
  assert.match(script,/joinAudio"\)\.hidden=true/);
  assert.match(script,/joinAudio"\)\.hidden=false/);
  assert.match(script,/joinAudio"\)\.disabled=!signedIn/);
  assert.match(script,/if\(joined\|\|joining\|\|finishing\|\|!currentCallOwner\(\)/);
  assert.match(script,/const PRIVATE_CALL_TYPE="nbl_private"/);
  assert.match(script,/if\(access\.user\?\.id!==owner/);
  assert.match(script,/call\.bindAudioElement/);
  assert.doesNotMatch(page,/NBL_VIDEO_API_SECRET|STREAM_API_SECRET/);
});

import {runInNewContext} from "node:vm";
// Run the exact branch helper against scoped, in-memory call receipts;
// no SDK imports, identity lookup, media access, provider, or network.
function endFixture({finishResult={ok:true,ended:true},finishError=false,leaveError=false,pending=false}={}){
 const start=script.indexOf("function endReceiptConfirmed(");
 const end=script.indexOf("async function boot()",start);
 assert.ok(start>=0&&end>start,"receipt handler must exist in call client");
 const fields=Object.fromEntries(["#join","#joinAudio","#leave"].map(k=>[k,{hidden:false,disabled:false,textContent:""}]));
 let requests=0,leaves=0,notes=[],resolveFinish;
 const context={owner:"fixture",ownerSessionId:"sess_fixture",clerk:{isSignedIn:true,session:{id:"sess_fixture"},user:{id:"fixture"}},finishing:false,
   callId:"00000000-0000-4000-8000-000000000000",validCallId:()=>true,
   $:k=>fields[k],status:v=>notes.push(v),
   async leave(){leaves++;return !leaveError;},
   async videoRequest(action){assert.equal(action,"finish");requests++;
      if(finishError)throw new Error("denied");
      if(pending)return new Promise(resolve=>resolveFinish=resolve);
      return finishResult;
   }};
 runInNewContext(script.slice(start,end)+"; globalThis.run=finishOwnCall;",context);
 return {run:context.run,context,fields,notes,counts:()=>({requests,leaves}),resolve:value=>resolveFinish(value)};
}
test("end-call receipt must be explicitly successful; no unconfirmed end claim",async()=>{
 const missing=endFixture({finishResult:{ok:true}});
 await missing.run();
 assert.deepEqual(missing.counts(),{requests:1,leaves:1});
 assert.match(missing.notes.at(-1),/did not confirm/);
 assert.equal(missing.fields["#leave"].textContent,"Retry end call");
 const rejected=endFixture({finishError:true});
 await rejected.run();
 assert.match(rejected.notes.at(-1),/did not confirm/);
 const stringFlag=endFixture({finishResult:{ok:true,ended:"true"}});
 await stringFlag.run();assert.match(stringFlag.notes.at(-1),/did not confirm/);
 const success=endFixture();await success.run();
 assert.match(success.notes.at(-1),/NBL marked the call ended/);
 assert.doesNotMatch(success.notes.at(-1),/every remote|for everyone/);
 assert.equal(success.fields["#leave"].hidden,true);
 assert.equal(success.fields["#join"].disabled,true);
 const cleanupFailed=endFixture({leaveError:true});
 await cleanupFailed.run();
 assert.match(cleanupFailed.notes.at(-1),/Local cleanup could not be confirmed/);
});
test("local cleanup begins without waiting for remote receipt and duplicate taps are held",async()=>{
 const pending=endFixture({pending:true});
 const run=pending.run();
 assert.deepEqual(pending.counts(),{requests:1,leaves:1});
 await pending.run();
 assert.deepEqual(pending.counts(),{requests:1,leaves:1});
 pending.resolve({ok:true,ended:true});await run;
 assert.match(pending.notes.at(-1),/NBL marked the call ended/);
});
test("decline never opens or leaves media and requires confirmed receipt",async()=>{
 const denied=endFixture({finishResult:{ok:true,ended:false}});
 await denied.run({decline:true});
 assert.deepEqual(denied.counts(),{requests:1,leaves:0});
 assert.match(denied.notes.at(-1),/Could not confirm.*declined/);
 assert.equal(denied.fields["#leave"].textContent,"Retry decline");
 assert.equal(denied.fields["#joinAudio"].disabled,true);
 const success=endFixture();
 await success.run({decline:true});
 assert.deepEqual(success.counts(),{requests:1,leaves:0});
 assert.equal(success.notes.at(-1),"Call declined.");
});
test("account change during finish suppresses stale confirmation and retry",async()=>{
 const f=endFixture({pending:true});
 const run=f.run();f.context.clerk.user.id="other";f.resolve({ok:true,ended:true});
 await run;
 assert.match(f.notes.at(-1),/Account changed/);
 assert.equal(f.fields["#leave"].hidden,true);
 assert.equal(f.fields["#joinAudio"].disabled,true);
 await f.run();assert.deepEqual(f.counts(),{requests:1,leaves:1});
});

test("actual leave helper returns false on Stream leave or disconnect failure",async()=>{
 const start=script.indexOf("async function closeCallMedia(");
 const end=script.indexOf("async function join(",start);
 assert.ok(start>=0&&end>start);
 for(const failure of ["none","leave","disconnect"]){
   const fields=Object.fromEntries(["#participants","#join","#joinAudio","#leave","#camera","#microphone","#callSound"].map(k=>[k,{hidden:false}]));
   let notes=[], calls=[];
   const context={sub:{unsubscribe(){}},clearTracks(){},call:{camera:{async disable(){calls.push("camera-disable");}},microphone:{async disable(){calls.push("microphone-disable");}},async leave(){calls.push("leave");if(failure==="leave")throw Error("failed");}},
     client:{async disconnectUser(){calls.push("disconnect");if(failure==="disconnect")throw Error("failed");}},joined:true,mediaWarning:"",audioIntent:true,callGeneration:0,
     $:k=>fields[k],status:v=>notes.push(v)};
   runInNewContext(script.slice(start,end)+"; globalThis.run=leave;",context);
   assert.equal(await context.run(),failure==="none");
   assert.deepEqual(calls,["camera-disable","microphone-disable","leave","disconnect"]);
   assert.equal(context.joined,false);
   assert.equal(fields["#participants"].hidden,true);
   if(failure!=="none")assert.match(notes.at(-1),/not be confirmed/);
 }
});

// New independent account/permission lifecycle fixtures.
const source=script;
const callId="32ecc866-a717-4a25-999e-1b8fd067dce0";
function deferred(){let resolve;const promise=new Promise(r=>{resolve=r});return {promise,resolve};}
function fixture(source,{pendingCamera=false,pendingJoin=false,pendingReceipt=false}={}){
 const events=[],nodes=new Map(),listeners=[];
 const cameraGate=deferred(),joinGate=deferred(),receiptGate=deferred();
 const state={camera:false,microphone:false,joined:false};
 const fakeCall={
  camera:{state:{status:"disabled"},async enable(){events.push("camera-enable");if(pendingCamera)await cameraGate.promise;state.camera=true;},async disable(){events.push("camera-disable");state.camera=false;},async toggle(){state.camera=!state.camera;}},
  microphone:{state:{status:"disabled"},async enable(){events.push("microphone-enable");state.microphone=true;},async disable(){events.push("microphone-disable");state.microphone=false;},async toggle(){state.microphone=!state.microphone;}},
  async join(opts){assert.equal(opts.create,false);events.push("join");if(pendingJoin)await joinGate.promise;state.joined=true;},
  async leave(){events.push("leave");state.joined=false;state.camera=false;state.microphone=false;},
  state:{participants$:{subscribe(){events.push("subscribe");return {unsubscribe(){events.push("unsubscribe")}}}}}
 };
 class StreamVideoClient{
  constructor(){events.push("construct");}
  call(type,id){assert.equal(type,"nbl_private");assert.equal(id,callId);return fakeCall;}
  async disconnectUser(){events.push("disconnect");}
 }
 const document={querySelector(id){if(!nodes.has(id))nodes.set(id,{hidden:false,disabled:false,textContent:"",replaceChildren(){},addEventListener(){}});return nodes.get(id);}};
 const fixtureClerk={isSignedIn:true,user:{id:"user_A"},session:{id:"sess_A",async getToken(){return "synthetic-token";}},addListener(fn){listeners.push(fn);}};
 const api={ok:true,user:{id:"user_A"},key:"fixture-key",token:"fixture-token",callType:"nbl_private",callId};
 let exposed;
 const js=source.replace(/^import .*;$/gm,"").replace(/void boot\(\);\s*$/,"");
 runInNewContext(js+"\nclerk=fixtureClerk; expose({boot,join,leave});",{
  window:{addEventListener(){}},location:{href:"https://fixture.invalid/messenger/call.html?call="+callId},
  document,fixtureClerk,StreamVideoClient,URL,AbortSignal,console,expose:x=>{exposed=x},
  fetch:async()=>({ok:true,json:async()=>{events.push("receipt");if(pendingReceipt)await receiptGate.promise;return api;}})
 });
 const switchActor=()=>{fixtureClerk.user={id:"user_B"};fixtureClerk.session={id:"sess_B"};listeners.forEach(fn=>fn());};
 const changeSession=()=>{fixtureClerk.session={id:"sess_new"};listeners.forEach(fn=>fn());};
 async function waitEvent(name){for(let i=0;i<100&&!events.includes(name);i++)await Promise.resolve();assert.ok(events.includes(name),name);}
 return {events,state,...exposed,switchActor,changeSession,waitEvent,cameraGate,joinGate,receiptGate};
}
test("camera permission resolving after account change cannot survive or join",async()=>{
 const f=fixture(source,{pendingCamera:true});await f.boot();const p=f.join();
 await f.waitEvent("camera-enable");f.switchActor();await f.waitEvent("disconnect");
 f.cameraGate.resolve();await p;
 assert.equal(f.state.camera,false);assert.equal(f.state.microphone,false);assert.equal(f.state.joined,false);
 assert.equal(f.events.includes("microphone-enable"),false);assert.equal(f.events.includes("join"),false);
});
test("account changes while server response body is pending: no SDK/media constructed",async()=>{
 const f=fixture(source,{pendingReceipt:true});await f.boot();const p=f.join();
 await f.waitEvent("receipt");f.switchActor();f.receiptGate.resolve();await p;
 assert.equal(f.events.includes("construct"),false);
 assert.equal(f.events.includes("camera-enable"),false);
});
test("pending provider join returning after account switch closes exact old call again",async()=>{
 const f=fixture(source,{pendingJoin:true});await f.boot();const p=f.join({audioOnly:true});
 await f.waitEvent("join");f.switchActor();await f.waitEvent("disconnect");f.joinGate.resolve();await p;
 assert.equal(f.state.joined,false);assert.equal(f.state.microphone,false);assert.equal(f.state.camera,false);
 assert.equal(f.events.includes("camera-enable"),false);
 assert.equal(f.events.includes("subscribe"),false);
});
test("audio-only consent: no camera enable, private existing call, clean disconnect",async()=>{
 const f=fixture(source);await f.boot();assert.equal(f.events.length,0);
 await f.join({audioOnly:true});assert.equal(f.state.joined,true);assert.equal(f.state.camera,false);
 assert.equal(f.events.includes("camera-enable"),false);assert.equal(f.events.includes("microphone-enable"),true);
 await f.leave();assert.equal(f.state.joined,false);assert.equal(f.state.microphone,false);
});
test("same identity with a new Clerk session invalidates old media",async()=>{
 const f=fixture(source);await f.boot();await f.join({audioOnly:true});f.changeSession();
 await f.waitEvent("disconnect");
 assert.equal(f.state.joined,false);assert.equal(f.state.camera,false);assert.equal(f.state.microphone,false);
});
