// Shared web diagnostic candidate, not automatically initialized or deployed.
// Product-specific consent and Firebase Web registration required. Manual fixed-name traces only.
const SDK="https://www.gstatic.com/firebasejs/13.2.0/";
export async function loadNblFirebasePerformance(){
 const [app,performance]=await Promise.all([import(SDK+"firebase-app.js"),import(SDK+"firebase-performance.js")]);
 return {app,performance};
}
export function createNblWebPerformance({config,consent,load,allowedAppId}={}){
 const project="project-e2272e79-b25e-4100-908";
 const valid=()=>config&&config.projectId===project&&typeof allowedAppId==="string"&&/^1:956070126246:web:[a-f0-9]+$/.test(allowedAppId)&&config.appId===allowedAppId&&typeof config.apiKey==="string"&&config.apiKey.length>10&&typeof consent==="function"&&typeof load==="function";
 const permitted=()=>{try{return consent()===true}catch{return false}};
 const names=new Set(["nbl_page_ready","nbl_public_request","nbl_ui_render","nbl_home_public_load"]);
 let epoch=0,client=null,sdk=null,pending=null;const active=new Set();
 function disable(){epoch++;for(const stop of active){stop(false)}active.clear();if(client){client.dataCollectionEnabled=false;client.instrumentationEnabled=false;}return false;}
 async function enable(){
  if(!valid()||!permitted())return false;
  if(client){if(!permitted())return disable();client.instrumentationEnabled=false;client.dataCollectionEnabled=true;return true;}
  if(pending)return pending;
  const ticket=epoch;
  pending=(async()=>{try{
   const s=await load();if(ticket!==epoch||!permitted())return false;
   if(typeof s.performance.initializePerformance!=="function"||typeof s.performance.trace!=="function"||ticket!==epoch||!permitted())return false;
   const name="[DEFAULT]";
   const existing=s.app.getApps().find(x=>x.name===name);
   if(existing&&(existing.options.appId!==allowedAppId||existing.options.projectId!==project))return false;
   const app=existing||s.app.initializeApp(config);
   client=s.performance.initializePerformance(app,{dataCollectionEnabled:false,instrumentationEnabled:false});
   sdk=s.performance;client.instrumentationEnabled=false;
   if(ticket!==epoch||!permitted())return disable();
   client.dataCollectionEnabled=true;return true;
  }catch{disable();return false;}finally{pending=null;}})();
  return pending;
 }
 async function measure(name,work){
  if(typeof work!=="function")throw Error("work_required");
  if(!names.has(name)||!permitted()||!client||!client.dataCollectionEnabled)return work();
  let trace;
  try{trace=sdk.trace(client,name);trace.start()}catch{return work()}
  let done=false;
  const finish=send=>{if(done)return;done=true;active.delete(finish);if(send&&permitted()&&client.dataCollectionEnabled)try{trace.stop()}catch{}};
  active.add(finish);
  try{return await work()}finally{finish(true)}
 }
 function record(name,start,duration){
  if(!names.has(name)||!permitted()||!client?.dataCollectionEnabled||!Number.isFinite(start)||start<=0||!Number.isFinite(duration)||duration<=0||duration>300000)return false;
  try{sdk.trace(client,name).record(Math.round(start),Math.max(1,Math.round(duration)));return true}catch{return false}
 }
 return Object.freeze({enable,disable,measure,record});
}
export async function tests(){
 const config={projectId:"project-e2272e79-b25e-4100-908",appId:"1:956070126246:web:abcdef",apiKey:"public-example-key"};
 let consent=false,loads=0,starts=0,stops=0,client;
 const load=async()=>{loads++;return {app:{getApps:()=>[],initializeApp:(x)=>({options:x,name:"[DEFAULT]"})},performance:{initializePerformance:(_,opts)=>(client={...opts}),trace:()=>({start:()=>starts++,stop:()=>stops++,record:(start,duration)=>{if(start>0&&duration>0)stops++}})}}};
 const assert=(x)=>{if(!x)throw Error("assertion_failed")};
 const m=createNblWebPerformance({config,allowedAppId:config.appId,consent:()=>consent,load});
 assert(await m.enable()===false&&loads===0);
 consent=true;assert(await m.enable()===true&&loads===1&&client.instrumentationEnabled===false);
 assert(await m.measure("nbl_page_ready",async()=>7)===7&&starts===1&&stops===1);
 await m.measure("private-path",()=>true);assert(starts===1);
 let failed=false;try{await m.measure("nbl_ui_render",()=>{throw Error("app_error")})}catch{failed=true}assert(failed&&stops===2);
 consent=false;m.disable();assert(!client.dataCollectionEnabled);await m.measure("nbl_page_ready",()=>true);assert(starts===2);
 consent=true;assert(await m.enable()===true);assert(m.record("nbl_home_public_load",1700000000000,234)===true&&stops===3);assert(m.record("nbl_home_public_load",0,234)===false);assert(m.record("private",1700000000000,234)===false);m.disable();
 const wrong=createNblWebPerformance({config,allowedAppId:"1:956070126246:web:123",consent:()=>true,load});assert(await wrong.enable()===false&&loads===1);
 let release;const wait=new Promise(r=>release=r);let current=true;
 const race=createNblWebPerformance({config,allowedAppId:config.appId,consent:()=>current,load:async()=>{await wait;return load()}});
 const init=race.enable();current=false;race.disable();release();assert(await init===false);
 return 12;
}
