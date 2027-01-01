// NBL AI website assistant switch. Reuse the existing resident text controller,
// not a Pulse view, feed, social token, new provider, or payment rail.
import {createPulseNovaResident,pulseClerkSession} from "./pulse/my-pulse-nova-resident.mjs";

export function mountNblAiNovaSwitch(panel,{beforeSwitch=()=>{},close=()=>{},mountResident=mountNblAiNovaText,observe=globalThis.MutationObserver}={}){
 if(!panel||panel.dataset.nblAiPaired==="true")return null;
 const d=panel.ownerDocument,beans=panel.querySelector(".nbl-beans-card"),title=beans?.querySelector(".nbl-beans-title-wrap > div");
 if(!beans||!title)return null;
 const el=(tag,text,cls)=>{const n=d.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(text,label)=>{const b=el("button",text,"nbl-ai-switch-button");b.type="button";b.setAttribute("aria-label",label);return b;};
 const toNova=button("Nova","Switch to Nova");toNova.setAttribute("aria-controls","nbl-ai-nova-card");
 const nova=el("section",undefined,"nbl-beans-card nbl-ai-nova-card");nova.id="nbl-ai-nova-card";nova.hidden=true;nova.setAttribute("role","dialog");nova.setAttribute("aria-modal","true");nova.setAttribute("aria-labelledby","nbl-ai-nova-title");
 const head=el("header",undefined,"nbl-ai-nova-head");
 const art=el("img");art.src="/pulse/assets/nova/nova-idle.webp";art.alt="Nova";art.width=88;art.height=88;
 const name=el("div"),brand=el("p","NBL AI"),heading=el("h2","Nova");heading.id="nbl-ai-nova-title";name.append(brand,heading);
 const back=button("Beans","Switch to Beans"),exit=button("✕","Close NBL AI");head.append(art,name,back,exit);
 const host=el("div",undefined,"nbl-ai-nova-resident");host.dataset.nblNovaResident="held";
 const account=el("a","Manage NBL account");account.href="/account.html";account.className="nbl-ai-account-link";
 nova.append(head,host,account);panel.append(nova);title.append(toNova);panel.dataset.nblAiPaired="true";panel.dataset.nblAiAssistant="beans";
 const css=d.createElement("link");css.rel="stylesheet";css.href="/nbl-ai-nova-switch.css?v=20270101-shared-equipment";d.head.append(css);
 let client=null,active=false;
 const restore=({focus=false}={})=>{if(!active)return;active=false;panel.dataset.nblAiAssistant="beans";client?.clearView();nova.hidden=true;beans.hidden=false;panel.setAttribute("aria-label","Beans AI assistant");if(focus&&!panel.hidden)toNova.focus();};
 toNova.addEventListener("click",()=>{
  if(active||panel.hidden)return;beforeSwitch();
  if(!client)client=mountResident(host,{surface:"nbl-ai"});
  if(!client)return;
  active=true;panel.dataset.nblAiAssistant="nova";beans.hidden=true;nova.hidden=false;panel.setAttribute("aria-label","Nova AI assistant");
  back.focus();void client.check();
 });
 back.addEventListener("click",()=>restore({focus:true}));
 exit.addEventListener("click",()=>{restore();close();});
 if(observe)new observe(()=>{if(panel.hidden)restore();}).observe(panel,{attributes:true,attributeFilter:["hidden"]});
 return Object.freeze({toNova,back,nova,beans,restore,get active(){return active;}});
}


// Separate user-operated tools; no input or output enters the Meta resident controller.
const AI_CORE="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-core";
const AI_NOTICE="nbl-shared-openai-equipment-v1";
const AI_DISCLOSURE="Shared NBL equipment uses OpenAI, not Nova’s Meta model. Only the prompt and files you choose (or your own saved knowledge when selected) are processed. Provider retention may apply. Existing NBL membership and usage limits apply. Do not provide credentials or private child information. No chat history, posting or social permissions are included.";
const AI_TOOLS=Object.freeze({web:"Web search",code:"Code / data analysis",artifact:"Create a file",image:"Create an image",file:"Analyze a file",knowledge:"Search saved knowledge",transcribe:"Transcribe an audio file"});
const AI_MIMES=new Set(["image/png","image/jpeg","image/webp","image/gif","application/pdf","text/plain","text/markdown","text/csv","application/json"]);
const AI_AUDIO=new Set(["audio/webm","audio/mp4","audio/mpeg","audio/mp3","audio/wav","audio/x-wav","audio/ogg","audio/aac","audio/flac"]);
const sameOwner=(a,b)=>a&&b&&a.owner===b.owner&&a.id===b.id;
function mountSharedAiEquipment(d,clientOptions,isReady){
 const el=(tag,text)=>{const n=d.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const btn=text=>{const b=el("button",text);b.type="button";return b;};
 const host=el("section"),open=btn("Shared AI tools"),panel=el("div"),notice=el("p"),status=el("p"),form=el("div"),select=el("select"),prompt=el("textarea"),files=el("input"),run=btn("Run selected NBL tool"),results=el("div");
 host.className="nbl-ai-shared-equipment";panel.hidden=true;form.hidden=true;host.hidden=true;status.setAttribute("role","status");notice.textContent="Access is checked before use.";select.setAttribute("aria-label","Shared AI tool");prompt.setAttribute("aria-label","Prompt for NBL equipment");prompt.maxLength=6000;files.type="file";files.multiple=true;files.accept=[...AI_MIMES].join(",");files.setAttribute("aria-label","Files for selected equipment");files.hidden=true;
 form.append(select,prompt,files,run);panel.append(notice,status,form,results);host.append(open,panel);
 const session=clientOptions.session??pulseClerkSession,fetcher=clientOptions.fetchImpl??globalThis.fetch,makeId=clientOptions.makeId??(()=>crypto.randomUUID());
 let epoch=0,scope=null,busy=false,allowed=[],urls=[],controller=null;const uncertain=new Set();const key=s=>s.owner+"\u0000"+s.id;
 const current=()=>{try{return session();}catch{return null;}};
 const valid=()=>Boolean(isReady()&&sameOwner(scope,current()));
 const clear=()=>{if(busy&&scope)uncertain.add(key(scope));epoch++;scope=null;controller?.abort();controller=null;busy=false;allowed=[];open.disabled=false;panel.hidden=true;form.hidden=true;prompt.value="";files.value="";results.replaceChildren();status.textContent="";for(const u of urls)URL.revokeObjectURL(u);urls=[];};
 async function request(body,timeout){
  const e=epoch,s=scope;const token=await s.getToken();if(e!==epoch||!valid())return null;
  if(typeof token!=="string"||!token||token.length>16384)throw Error("Sign in again.");
  controller=new AbortController();const operation=controller;const timer=setTimeout(()=>operation.abort(),timeout);
  try{const r=await fetcher(AI_CORE+"/chat",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify(body),credentials:"omit",cache:"no-store",redirect:"error",signal:operation.signal});
   const data=await r.json();if(e!==epoch||!valid())return null;return {ok:r.ok,data};
  }finally{clearTimeout(timer);if(e===epoch)controller=null;}
 }
 const ready=state=>{host.hidden=!state;if(!state)clear();};
 const sync=()=>{if(scope&&!valid())clear();};
 const fileTool=()=>["file","transcribe"].includes(select.value);
 const inputHint=()=>select.value==="transcribe"?"Choose one supported audio file, up to 4 MiB.":select.value==="file"?"Choose 1–3 supported files, up to 4 MiB each and 8 MiB total.":"Choose a tool and enter only the input you want processed.";
 const configureFiles=()=>{files.hidden=!fileTool();files.value="";files.multiple=select.value!=="transcribe";files.accept=[...(select.value==="transcribe"?AI_AUDIO:AI_MIMES)].join(",");if(select.value==="transcribe")prompt.value="Transcribe this audio.";};
 select.addEventListener("change",()=>{configureFiles();status.textContent=inputHint();});
 open.addEventListener("click",async()=>{
  if(busy||!isReady())return;clear();scope=current();if(!scope?.owner||!scope?.id||typeof scope.getToken!=="function"||!valid())return;
  panel.hidden=false;open.disabled=true;const e=epoch;
  if(uncertain.has(key(scope))){status.textContent="Previous equipment request unconfirmed; check usage before another request.";return;}
  status.textContent="Checking signed account tool access…";
  try{
   const r=await request({persona:"nova",sharedEquipment:{action:"status"}},15000);
   if(e!==epoch||!r)return;
   if(!r.ok||r.data?.identity!=="nbl_equipment"||r.data?.available!==true||r.data?.notice!==AI_NOTICE||r.data?.disclosure!==AI_DISCLOSURE){status.textContent="Shared AI tools are not available for this account.";return;}
   allowed=(Array.isArray(r.data.tools)?r.data.tools:[]).filter(x=>Object.hasOwn(AI_TOOLS,x));
   select.replaceChildren(...allowed.map(x=>{const option=el("option",AI_TOOLS[x]);option.value=x;return option;}));
   notice.textContent=AI_DISCLOSURE;
   configureFiles();form.hidden=!allowed.length;status.textContent=allowed.length?inputHint():"No tools available.";
  }catch{if(e===epoch)status.textContent="Could not verify shared equipment."; }
  finally{if(e===epoch)open.disabled=false;}
 });
 run.addEventListener("click",async()=>{
  if(busy||!valid()||!allowed.includes(select.value)||!prompt.value.trim()||prompt.value.length>6000)return;
  const tool=select.value,e=epoch,s=scope,q=prompt.value.trim(),chosen=["file","transcribe"].includes(tool)?[...files.files]:[];
  if(["file","transcribe"].includes(tool)&&(!chosen.length||chosen.length>(tool==="transcribe"?1:3)||chosen.some(f=>!(tool==="transcribe"?AI_AUDIO:AI_MIMES).has(f.type)||f.size<1||f.size>4*1024*1024)||chosen.reduce((sum,f)=>sum+f.size,0)>8*1024*1024)){status.textContent=inputHint();return;}
  busy=true;run.disabled=open.disabled=select.disabled=prompt.disabled=files.disabled=true;status.textContent="Running only the selected NBL equipment…";results.replaceChildren();let dispatched=false;
  try{
   const attachments=[];
   for(const f of chosen){const bytes=new Uint8Array(await f.arrayBuffer());let binary="";for(let i=0;i<bytes.length;i+=8192)binary+=String.fromCharCode(...bytes.subarray(i,i+8192));attachments.push({name:f.name,mime:f.type,data:btoa(binary)});}
   if(e!==epoch||!valid())return;
   const id=makeId();dispatched=true;const r=await request({persona:"nova",sharedEquipment:{action:"run",notice:AI_NOTICE,tool,requestId:id,prompt:q,attachments}},90000);
   if(e!==epoch||!r){uncertain.add(key(s));return;}
   const p=r.data;
   if(!r.ok||p?.identity!=="nbl_equipment"||p?.provider!=="openai"||p?.tool!==tool||p?.requestId!==id||p?.ephemeral!==true||p?.modelUsed!==true||typeof p.message!=="string"){
    if(p?.identity==="nbl_equipment"&&p?.providerAttempted===false){status.textContent="Equipment did not start. Check availability or input.";return;}
    throw Error("Equipment outcome unconfirmed. No automatic retry.");
   }
   prompt.value="";files.value="";
   results.append(el("h4","NBL Equipment · OpenAI"),el("p",p.message));
   for(const source of (p.sources??[]).slice(0,8)){if(!/^https?:\/\//i.test(source?.url??""))continue;const link=el("a",String(source.title||source.url));link.href=source.url;link.target="_blank";link.rel="noopener noreferrer";results.append(link);}
   for(const src of (p.generatedImages??[]).slice(0,2)){if(typeof src!=="string"||!/^data:image\/png;base64,iVBOR[A-Za-z0-9+/=]+$/.test(src))continue;const image=el("img");image.src=src;image.alt="Generated NBL equipment image";image.style.maxWidth="100%";results.append(image);}
   for(const f of (p.artifacts??[]).slice(0,4)){try{if(typeof f.data!=="string"||f.data.length>8388608||typeof f.filename!=="string")continue;const raw=atob(f.data);if(raw.length!==f.sizeBytes)continue;const blob=new Blob([Uint8Array.from(raw,c=>c.charCodeAt(0))],{type:"application/octet-stream"});const url=URL.createObjectURL(blob);urls.push(url);const link=el("a","Download "+f.filename);link.href=url;link.download=f.filename;results.append(link);}catch{}}
   status.textContent="Verified equipment result. It is not a Nova model reply.";
  }catch{if(dispatched)uncertain.add(key(s));if(e===epoch){status.textContent=dispatched?"Equipment outcome unconfirmed. No automatic retry.":"Could not prepare the selected input.";if(dispatched)form.hidden=true;}}
  finally{if(e===epoch){busy=false;run.disabled=open.disabled=select.disabled=prompt.disabled=files.disabled=false;}}
 });
 return {host,ready,sync,clear};
}


// User-selected official reply playback, distinct from device speech and Nova's
// text model. No provider call to check status; no playback fallback or auto retry.
const VOICE_NOTICE="nova-official-elevenlabs-playback-v1";
const VOICE_MODEL="eleven_flash_v2_5";
const VOICE_DISCLOSURE="Official Nova playback uses ElevenLabs. Only the selected stored Nova reply is sent to generate speech; provider retention may apply. Existing voice allowance applies. Device read-aloud is separate and requires no NBL provider request.";
function mountOfficialNovaVoice(d,clientOptions,isReady,selectedReply,stopDevice){
 const el=(tag,text)=>{const n=d.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const host=el("section"),notice=el("p",VOICE_DISCLOSURE),listen=el("button","Listen with Nova’s official voice"),status=el("p"),audio=el("audio");
 host.hidden=true;listen.type="button";listen.disabled=true;status.setAttribute("role","status");audio.controls=true;audio.hidden=true;host.append(notice,listen,status,audio);
 const session=clientOptions.session??pulseClerkSession,fetcher=clientOptions.fetchImpl??globalThis.fetch;
 let scope=null,epoch=0,checked=false,available=false,checking=false,pending=false,controller=null;const uncertain=new Set();
 const key=s=>s.owner+"\u0000"+s.id;
 const active=()=>{try{return session();}catch{return null;}};
 const valid=()=>Boolean(isReady()&&sameOwner(scope,active()));
 const stop=()=>{try{audio.pause();audio.removeAttribute("src");audio.load();}catch{}audio.hidden=true;};
 const clear=()=>{if(pending&&scope)uncertain.add(key(scope));epoch++;controller?.abort();controller=null;pending=false;checking=false;checked=false;available=false;scope=null;stop();host.hidden=true;listen.disabled=true;status.textContent="";};
 async function request(body,timeout){
  const e=epoch,s=scope,token=await s.getToken();if(e!==epoch||!valid()||typeof token!=="string"||!token)throw Error("Voice session changed.");
  const operation=new AbortController();controller=operation;const timer=setTimeout(()=>operation.abort(),timeout);
  try{
   const res=await fetcher(AI_CORE+"/voice/speak",{method:"POST",headers:{authorization:"Bearer "+token,"content-type":"application/json"},body:JSON.stringify(body),cache:"no-store",credentials:"omit",redirect:"error",signal:operation.signal});
   const data=await res.json();if(e!==epoch||!valid())throw Error("Voice session changed.");
   return {ok:res.ok,data};
  }finally{clearTimeout(timer);if(controller===operation)controller=null;}
 }
 async function check(){
  if(!isReady()){clear();return;}
  const next=active();if(!sameOwner(scope,next)){clear();scope=next;}if(!scope||checking)return;
  const text=selectedReply();listen.disabled=!available||pending||!text||text.length>1600||uncertain.has(key(scope));
  if(checked)return;
  checked=true;checking=true;const e=epoch;
  try{
   const r=await request({persona:"nova",action:"status"},15000),p=r.data;
   if(e!==epoch||!valid())return;
   available=r.ok&&p?.identity==="nova"&&p?.voice==="official"&&p?.voiceProvider==="ElevenLabs"&&p?.available===true&&p?.notice===VOICE_NOTICE&&p?.disclosure===VOICE_DISCLOSURE;
   host.hidden=!available;listen.disabled=!available||!selectedReply()||selectedReply().length>1600||uncertain.has(key(scope));
   if(available&&uncertain.has(key(scope)))status.textContent="Previous playback outcome unconfirmed. Check account usage; no automatic retry.";
  }catch{}finally{if(e===epoch)checking=false;}
 }
 listen.addEventListener("click",async()=>{
  const text=selectedReply();if(!available||!valid()||pending||uncertain.has(key(scope))||!text||text.length>1600)return;
  stopDevice();stop();pending=true;listen.disabled=true;status.textContent="Preparing Nova’s official voice…";const e=epoch,s=scope;
  try{
   const r=await request({persona:"nova",action:"speak",notice:VOICE_NOTICE,text},90000),p=r.data;
   if(e!==epoch||!valid())return;
   if(!r.ok||p?.identity!=="nova"||p?.voice!=="official"||p?.voiceProvider!=="ElevenLabs"||p?.model!==VOICE_MODEL||typeof p.audio!=="string"||!/^data:audio\/mpeg;base64,[A-Za-z0-9+/=]+$/.test(p.audio)){
    if(p?.providerAttempted!==false)uncertain.add(key(s));status.textContent="Nova official playback unavailable. Device read-aloud remains separate.";return;
   }
   audio.src=p.audio;audio.hidden=false;status.textContent=p.cacheHit?"Nova’s saved voice recording.":"Nova’s official voice recording.";
   // User can replay the received audio locally without another provider request.
   try{await audio.play();}catch{}
  }catch{uncertain.add(key(s));if(e===epoch)status.textContent="Playback outcome unconfirmed. No automatic retry.";}
  finally{if(e===epoch){pending=false;listen.disabled=uncertain.has(key(s))||!selectedReply()||selectedReply().length>1600;}}
 });
 return {host,check,clear,stop};
}

// Direct assistant presentation only. All request, consent, allowance,
// identity, account-change and uncertain-outcome rules are the existing
// shared controller's responsibility. Do not fork the Pulse-owned source.
export function mountNblAiNovaText(host,{clientOptions={}}={}){
 const d=host.ownerDocument;
 const el=(tag,text)=>{const n=d.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const button=text=>{const b=el("button",text);b.type="button";return b;};
 const status=el("p");status.setAttribute("role","status");status.setAttribute("aria-live","polite");
 const check=button("Check Nova access");
 const notice=el("div"),disclosure=el("p"),agreement=el("label"),confirm=el("input");confirm.type="checkbox";
 agreement.append(confirm,d.createTextNode(" I read and agree to the Nova text notice."));
 const accept=button("Accept Nova text consent"),revoke=button("Withdraw Nova text consent");
 notice.append(disclosure,agreement,accept,revoke);
 const chat=el("div"),thread=el("div"),input=el("textarea"),label=el("label","Ask Nova (text only)"),send=button("Send to Nova");
 const equipment=el("div"),reader=button("PDF reader (on device)"),readAloud=button("Read last reply (device voice)");
 const equipmentStatus=el("p");equipmentStatus.setAttribute("role","status");
 const link=(name,path)=>{const a=el("a",name);a.href=path;a.className="nbl-ai-account-link";return a;};
 equipment.append(el("h3","Shared NBL equipment"),reader,readAloud,link("Still visual editor","/still.html"),link("Music studio","/studio/"),link("Directions","/navigation.html"),equipmentStatus);
 let equipmentEpoch=0,readerOpen=false,currentUtterance=null,pdfLoad=null;
 const closeEquipment=()=>{equipmentEpoch++;if(readerOpen){readerOpen=false;globalThis.window?.NblDevicePdf?.close?.();}if(currentUtterance){currentUtterance=null;globalThis.window?.speechSynthesis?.cancel();}equipmentStatus.textContent="";};
 const loadPdf=()=>{if(globalThis.window?.NblDevicePdf)return Promise.resolve();if(!pdfLoad)pdfLoad=new Promise((resolve,reject)=>{const s=d.createElement("script");s.src="/nbl-device-pdf.js?v=20270101-shared-reader";s.onload=resolve;s.onerror=()=>reject(Error("PDF reader unavailable"));d.head.append(s);}).catch(error=>{pdfLoad=null;throw error;});return pdfLoad;};
 input.id="nblAiNovaText";input.maxLength=6000;input.rows=3;label.htmlFor=input.id;thread.setAttribute("aria-live","polite");
 chat.append(thread,label,input,send);
 host.replaceChildren(status,check,notice,chat,equipment,el("p","Nova’s model supports text only. Shared AI tools run separately when your account is eligible; no social actions are included."));
 let previous=null;
 let shared=null,officialVoice=null;
 const paint=state=>{
  shared?.ready(state.status==="ready"&&!state.uncertain&&state.consentActive);
  if(officialVoice){if(state.status==="ready"&&state.consentActive&&!state.uncertain)void officialVoice.check();else officialVoice.clear();}
  status.textContent=state.message;check.disabled=state.busy;
  notice.hidden=!state.notice;disclosure.textContent=state.notice?.text??"";
  agreement.hidden=state.status!=="consent_required";accept.hidden=agreement.hidden;
  if(state.status!==previous)confirm.checked=false;
  accept.disabled=state.busy||!confirm.checked;revoke.hidden=!state.consentActive;revoke.disabled=state.busy;
  chat.hidden=state.status!=="ready"&&!state.turns.length;
  input.disabled=send.disabled=state.busy||state.status!=="ready"||state.uncertain;
  if(state.status==="unchecked"||state.status==="signed_out"){input.value="";closeEquipment();}
  readAloud.disabled=!state.turns.some(t=>t.role==="nova");
  thread.replaceChildren(...state.turns.map(t=>el("p",(t.role==="nova"?"Nova: ":"You: ")+t.text)));
  previous=state.status;
 };
 const client=createPulseNovaResident({...clientOptions,onChange:paint});
 shared=mountSharedAiEquipment(d,clientOptions,()=>client.state.status==="ready"&&!client.state.uncertain&&client.state.consentActive);equipment.append(shared.host);
 officialVoice=mountOfficialNovaVoice(d,clientOptions,()=>client.state.status==="ready"&&!client.state.uncertain&&client.state.consentActive,()=>[...client.state.turns].reverse().find(t=>t.role==="nova")?.text,()=>{if(currentUtterance){currentUtterance=null;globalThis.window?.speechSynthesis?.cancel();}});equipment.append(officialVoice.host);
 let boundClerk=null;
 const sync=()=>{const clerk=globalThis.window?.Clerk;if(clerk&&clerk!==boundClerk&&typeof clerk.addListener==="function"){boundClerk=clerk;clerk.addListener(()=>{input.value="";client.sync();shared?.sync();});}const result=client.sync();shared?.sync();return result;};
 const refresh=()=>{sync();return client.check();};
 const clear=()=>{input.value="";closeEquipment();shared?.clear();officialVoice?.clear();client.clearView();};
 reader.addEventListener("click",async()=>{const epoch=equipmentEpoch;try{await loadPdf();if(epoch!==equipmentEpoch||!host.isConnected)return;if(globalThis.window?.NblDevicePdf?.supportsLocalOnly!==true)throw Error("Refresh this page to use the shared local PDF reader.");globalThis.window.NblDevicePdf.open({localOnly:true});readerOpen=true;}catch(error){if(epoch===equipmentEpoch)equipmentStatus.textContent=error?.message||"PDF reader unavailable.";}});
 readAloud.addEventListener("click",()=>{sync();officialVoice?.stop();const synth=globalThis.window?.speechSynthesis,Utterance=globalThis.window?.SpeechSynthesisUtterance,text=[...client.state.turns].reverse().find(t=>t.role==="nova")?.text;const voice=synth?.getVoices?.().find(v=>v.localService===true);if(!synth||!Utterance||!voice||!text){equipmentStatus.textContent="No on-device voice is available in this browser.";return;}if(currentUtterance){currentUtterance=null;synth.cancel();}const u=new Utterance(text);u.voice=voice;currentUtterance=u;u.onend=u.onerror=()=>{if(currentUtterance===u)currentUtterance=null;};synth.speak(u);equipmentStatus.textContent="Reading with an on-device voice, not Nova’s official voice.";});
 confirm.addEventListener("change",()=>{accept.disabled=!confirm.checked||client.state.busy;});
 check.addEventListener("click",()=>void refresh());
 accept.addEventListener("click",()=>{if(confirm.checked)void client.consent(true).then(s=>{if(s.consentActive&&!s.uncertain)void refresh();});});
 revoke.addEventListener("click",()=>void client.consent(false));
 send.addEventListener("click",()=>{const text=input.value;if(!text.trim()||input.disabled)return;input.value="";void client.send(text);});
 d.addEventListener?.("visibilitychange",()=>{if(d.hidden)clear();else sync();});globalThis.addEventListener?.("pagehide",clear);
 paint(client.state);sync();
 return Object.freeze({check:refresh,clearView:clear});
}
