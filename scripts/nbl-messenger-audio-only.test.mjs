// Public Messenger audio-only join smoke test. No network or live call.
import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const page=readFileSync(new URL("../messenger/call.html",import.meta.url),"utf8");
const script=readFileSync(new URL("../messenger/call.mjs",import.meta.url),"utf8");
test("the existing member-only call has an explicit no-camera join action",()=>{
  assert.match(page,/id="joinAudio" type="button">Join without camera/);
  assert.match(page,/id="join" type="button">Join video call/);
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
  assert.match(code,/if\(audioOnly\)\{try\{await call\.camera\.disable\(\)/);
  assert.match(code,/catch\{throw Error\("Could not confirm camera is off\. Call not joined\."\);\}/);
  assert.match(code,/else\{try\{await call\.camera\.enable\(\)/);
  assert.match(code,/await call\.microphone\.enable\(\)/);
  assert.match(script,/mediaWarning=\(!microphoneReady\|\|\(!audioOnly&&!cameraReady\)\)/);
});
test("both join actions have lifecycle and permission controls",()=>{
  assert.match(script,/joinAudio"\)\.disabled=true/);
  assert.match(script,/joinAudio"\)\.hidden=true/);
  assert.match(script,/joinAudio"\)\.hidden=false/);
  assert.match(script,/joinAudio"\)\.disabled=!signedIn/);
  assert.match(script,/if\(joined\|\|joining\|\|finishing\|\|!owner/);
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
 const context={owner:"fixture",clerk:{isSignedIn:true,session:{},user:{id:"fixture"}},finishing:false,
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
 const start=script.indexOf("async function leave(){");
 const end=script.indexOf("async function join(",start);
 assert.ok(start>=0&&end>start);
 for(const failure of ["none","leave","disconnect"]){
   const fields=Object.fromEntries(["#participants","#join","#joinAudio","#leave","#camera","#microphone","#callSound"].map(k=>[k,{hidden:false}]));
   let notes=[], calls=[];
   const context={sub:{unsubscribe(){}},clearTracks(){},call:{async leave(){calls.push("leave");if(failure==="leave")throw Error("failed");}},
     client:{async disconnectUser(){calls.push("disconnect");if(failure==="disconnect")throw Error("failed");}},joined:true,mediaWarning:"",audioIntent:true,
     $:k=>fields[k],status:v=>notes.push(v)};
   runInNewContext(script.slice(start,end)+"; globalThis.run=leave;",context);
   assert.equal(await context.run(),failure==="none");
   assert.deepEqual(calls,["leave","disconnect"]);
   assert.equal(context.joined,false);
   assert.equal(fields["#participants"].hidden,true);
   if(failure!=="none")assert.match(notes.at(-1),/not be confirmed/);
 }
});
