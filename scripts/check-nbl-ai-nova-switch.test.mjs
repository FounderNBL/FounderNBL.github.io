import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {mountNblAiNovaSwitch} from "../nbl-ai-nova-switch.mjs";
import {createPulseNovaResident} from "../pulse/my-pulse-nova-resident.mjs";

class Element {
 constructor(doc){this.ownerDocument=doc;this.dataset={};this.attrs={};this.children=[];this.events={};this.hidden=false;this.focused=false;}
 append(...x){this.children.push(...x);}
 setAttribute(k,v){this.attrs[k]=v;}
 addEventListener(k,v){this.events[k]=v;}
 click(){this.events.click?.();}
 focus(){this.focused=true;}
 querySelector(){return null;}
}
function fakeUi(){
 const d={createElement:()=>new Element(d)};d.head=d.createElement();
 const panel=d.createElement(),beans=d.createElement(),title=d.createElement();
 panel.querySelector=()=>beans;beans.querySelector=()=>title;
 return {panel,beans,title};
}
test("one NBL AI entry switches between distinct assistant surfaces without a Pulse session",()=>{
 const {panel,beans,title}=fakeUi();
 let mounts=0,checks=0,clears=0,closes=0,before=0,observe;
 const ui=mountNblAiNovaSwitch(panel,{beforeSwitch:()=>before++,close:()=>closes++,mountResident(host,options){
  mounts++;assert.equal(host.dataset.nblNovaResident,"held");assert.equal(options.surface,"nbl-ai");
  return {check(){checks++;},clearView(){clears++;}};
 },observe:class{constructor(cb){observe=cb;}observe(){} }});
 assert.equal(mounts,0);assert.equal(checks,0);assert.equal(ui.nova.hidden,true);
 assert.equal(mountNblAiNovaSwitch(panel),null);
 ui.toNova.click();assert.equal(before,1);assert.equal(mounts,1);assert.equal(checks,1);assert.equal(beans.hidden,true);assert.equal(ui.nova.hidden,false);assert.equal(panel.dataset.nblAiAssistant,"nova");
 ui.back.click();assert.equal(clears,1);assert.equal(beans.hidden,false);assert.equal(ui.nova.hidden,true);
 ui.toNova.click();assert.equal(mounts,1);assert.equal(checks,2);panel.hidden=true;observe();assert.equal(clears,2);assert.equal(beans.hidden,false);
 ui.toNova.click();assert.equal(checks,2);panel.hidden=false;ui.toNova.click();assert.equal(checks,3);
 ui.nova.children[0].children[3].click();assert.equal(closes,1);assert.equal(clears,3);
 assert.equal(title.children[0].attrs["aria-label"],"Switch to Nova");
});
test("shared exact text controller retains authenticated scope, consent and no provider retry",async()=>{
 let signed={owner:"user_Adult1",id:"sess_1",getToken:async()=>"test-token"};
 const text="Synthetic adult consent notice";
 const digest=Array.from(new Uint8Array(await crypto.subtle.digest("SHA-256",new TextEncoder().encode(text))),v=>v.toString(16).padStart(2,"0")).join("");
 const calls=[];
 const response=data=>({ok:true,status:200,json:async()=>data});
 const client=createPulseNovaResident({session:()=>signed,makeId:()=>"12345678-1234-4abc-8abc-123456789abc",fetchImpl:async(url,init)=>{
  calls.push({url,init});
  assert.match(url,/\/functions\/v1\/nbl-core\/(account\/summary|chat)$/);
  assert.equal(init.headers.authorization,"Bearer test-token");
  if(url.endsWith("/account/summary"))return response({assistantCapabilities:{nova:{provider:"Meta",mode:"restricted-adult-text",eligible:true,providerDispatch:true}},novaEnrollment:{status:"consented",consentActive:true,notice:{version:"nova-adult-standard-text-v1",text,digest}}});
  const req=JSON.parse(init.body);assert.equal(req.persona,"nova");assert.equal(req.mode,"nova");assert.equal(req.messages.length,1);
  return response({identity:"nova",speaker:"Nova",modelUsed:true,model:"muse-ember-1.1",source:"supabase-nbl-foundation-runtime",requestId:req.requestId,conversationId:"87654321-1234-4abc-8abc-123456789abc",message:"Test answer",sources:[],actions:[]});
 }});
 assert.equal(calls.length,0);await client.send("no access");assert.equal(calls.length,0);
 await client.check();assert.equal(client.state.status,"ready");
 await client.send("hello");assert.equal(calls.length,2);assert.equal(client.state.turns[1].role,"nova");
 signed={owner:"user_Adult2",id:"sess_2",getToken:async()=>"test-token"};client.sync();assert.equal(client.state.turns.length,0);await client.send("cannot inherit");assert.equal(calls.length,2);
});
test("official header mounts direct website switch, Pulse remains external and uses same controller",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 assert.match(read("nbl-world-header.js"),/import\("\/nbl-ai-nova-switch\.mjs\?v=20270101-nova-official-voice"\)/);
 assert.match(read("nbl-ai-nova-switch.mjs"),/import \{createPulseNovaResident,pulseClerkSession\} from "\.\/pulse\/my-pulse-nova-resident\.mjs"/);
 assert.match(read("nbl-ai-nova-switch.mjs"),/input\.id="nblAiNovaText"/);
 assert.doesNotMatch(read("nbl-ai-nova-switch.mjs"),/pulse:view-change|socialApp|identityHandle/);
 assert.doesNotMatch(read("nbl-ai-nova-switch.mjs"),/fetch\(|\/account\/summary|\/messenger\//);
 assert.match(read("nbl-ai-nova-switch.mjs"),/fetcher\(AI_CORE\+"\/chat"/);
 assert.match(read("nbl-ai-nova-switch.mjs"),/sharedEquipment:\{action:"run",notice:AI_NOTICE,tool,requestId:id,prompt:q,attachments\}/);
});

test("Nova opens existing independent reader and equipment without model or attachment authority",()=>{
 const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
 const nova=read("nbl-ai-nova-switch.mjs"),pdf=read("nbl-device-pdf.js");
 assert.match(nova,/NblDevicePdf\.open\(\{localOnly:true\}\)/);
 assert.match(nova,/supportsLocalOnly!==true/);
 assert.match(pdf,/onAttach=options\.localOnly===true\?null:/);
 assert.match(pdf,/beans\.hidden=options\.localOnly===true/);
 assert.match(nova,/localService===true/);
 assert.match(nova,/closeEquipment\(\);shared\?\.clear\(\);officialVoice\?\.clear\(\);client\.clearView\(\)/);
});

test("official voice uses only an explicit signed stored Nova reply and verified ElevenLabs receipt",()=>{
 const s=readFileSync(new URL("../nbl-ai-nova-switch.mjs",import.meta.url),"utf8");
 assert.match(s,/persona:"nova",action:"status"/);
 assert.match(s,/persona:"nova",action:"speak",notice:VOICE_NOTICE,text/);
 assert.match(s,/p\?\.voiceProvider!=="ElevenLabs"/);
 assert.match(s,/p\?\.model!==VOICE_MODEL/);
 assert.match(s,/officialVoice\?\.clear\(\);client\.clearView\(\)/);
});
