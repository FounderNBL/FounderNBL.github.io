// Pulse-owned Nova access control. Existing signed NBL Core only; no model key,
// provider endpoint, payment, account grant or social-action authority in this module.
const CORE="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-core";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const OWNER=/^user_[A-Za-z0-9]+$/;
const NOTICE="nova-adult-standard-text-v1";
const MODEL="muse-ember-1.1";
const HELD="Nova chat is not available for this account right now. Access requires verified adult eligibility, consent and funded usage. Guides remain free.";
const UNKNOWN="The request outcome is unconfirmed. No automatic retry. Check your account history before starting another turn; do not resend this request.";
const noAttempt="Nova could not start this turn. No model call was reported. Check availability again.";
const same=(a,b)=>Boolean(a&&b&&a.owner===b.owner&&a.id===b.id);
function validSession(s){return s&&OWNER.test(s.owner??"")&&typeof s.id==="string"&&s.id.length>0&&s.id.length<=256&&typeof s.getToken==="function"&&s.child!==true?s:null;}
export function pulseClerkSession(){
 const clerk=typeof window!=="undefined"?window.Clerk:null;
 if(!clerk?.isSignedIn||!clerk.user?.id||!clerk.session?.id)return null;
 const session=clerk.session;
 return validSession({owner:clerk.user.id,id:session.id,getToken:()=>session.getToken()});
}
async function noticeOf(value){
 if(value?.version!==NOTICE||typeof value.text!=="string"||!value.text.trim()||value.text.length>4000||!/^[a-f0-9]{64}$/.test(value.digest??""))return null;
 try{const b=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(value.text));const digest=Array.from(new Uint8Array(b),x=>x.toString(16).padStart(2,"0")).join("");return digest===value.digest?{version:value.version,digest,text:value.text}:null;}catch{return null;}
}
function stateOf({status="unchecked",message="Check Nova access when you're ready.",notice=null,consentActive=false,busy=false,uncertain=false,turns=[]}={}){return Object.freeze({status,message,notice:notice&&Object.freeze({...notice}),consentActive,busy,uncertain,turns:Object.freeze(turns.map(x=>Object.freeze({...x})))});}
export function createPulseNovaResident({session=pulseClerkSession,fetchImpl=globalThis.fetch,makeId=()=>crypto.randomUUID(),onChange=()=>{}}={}){
 let current=null,epoch=0,state=stateOf(),conversation=null;
 const uncertainSessions=new Set(),pendingSends=new Set();const sessionKey=s=>s.owner+"\u0000"+s.id;
 function emit(next){state=stateOf(next);onChange(state);return state;}
 function sync(){
  let fresh=null;try{fresh=validSession(session());}catch{}
  if(!same(current,fresh)&&!(current===null&&fresh===null)){
   if(current&&pendingSends.has(sessionKey(current)))uncertainSessions.add(sessionKey(current));
   current=fresh;epoch++;conversation=null;
   emit(fresh?stateOf({uncertain:uncertainSessions.has(sessionKey(fresh)),message:uncertainSessions.has(sessionKey(fresh))?UNKNOWN:undefined}):stateOf({status:"signed_out",message:"Sign in to your NBL account to check Nova access."}));
  }
  if(!current&&state.status!=="signed_out")emit({status:"signed_out",message:"Sign in to your NBL account to check Nova access."});
  return current;
 }
 function still(scope,version){sync();return same(current,scope)&&epoch===version;}
 async function request(scope,version,path,body,timeout=12000){
  const token=await scope.getToken();
  if(!still(scope,version))return null;
  if(typeof token!=="string"||!token||token.length>16384)throw Error("sign_in_required");
  const r=await fetchImpl(CORE+path,{method:body===undefined?"GET":"POST",headers:{authorization:"Bearer "+token, ...(body===undefined?{}:{"content-type":"application/json"})},...(body===undefined?{}:{body:JSON.stringify(body)}),cache:"no-store",redirect:"error",credentials:"omit",signal:AbortSignal.timeout(timeout)});
  if(!still(scope,version))return null;
  const data=await r.json();
  if(!still(scope,version))return null;
  return {ok:r.ok===true,status:r.status,data};
 }
 function held(message=HELD,extra={}){return emit({status:"held",message,turns:state.turns,uncertain:state.uncertain,...extra});}
 function uncertain(scope,version){
  uncertainSessions.add(sessionKey(scope));
  if(!still(scope,version))return state;
  return held(UNKNOWN,{uncertain:true,notice:state.notice,consentActive:state.consentActive});
 }
 async function check(){
  const scope=sync(),version=epoch;if(!scope||state.busy)return state;
  emit({...state,busy:true,message:"Checking current Nova access…"});
  try{
   const r=await request(scope,version,"/account/summary");
   if(!r||!still(scope,version))return state;
   if(!r.ok)return held("Nova access could not be verified. No chat was started.");
   const enrollment=r.data?.novaEnrollment,cap=r.data?.assistantCapabilities?.nova;
   const notice=await noticeOf(enrollment?.notice);
   if(!still(scope,version))return state;
   const consentActive=enrollment?.consentActive===true&&Boolean(notice);
   const ambiguous=uncertainSessions.has(sessionKey(scope));
   if(ambiguous)return held(UNKNOWN,{uncertain:true,notice,consentActive});
   if(cap?.provider==="Meta"&&cap?.mode==="restricted-adult-text"&&cap?.eligible===true&&cap?.providerDispatch===true&&enrollment?.status==="consented"&&consentActive){
    return emit({status:"ready",message:"Nova text is available. Existing shared allowance and service funding limits apply. Sending never authorizes posting or paid media.",notice,consentActive,turns:state.turns});
   }
   if(enrollment?.status==="consent_required"&&notice&&!consentActive){
    return emit({status:"consent_required",message:"Read the notice and choose whether to enable Nova text. Consent does not itself guarantee funded availability.",notice,turns:state.turns});
   }
   return held(HELD,{notice,consentActive});
  }catch{if(!still(scope,version))return state;return held("Nova access could not be verified. No chat was started.");}
 }
 async function consent(accepted){
  const scope=sync(),version=epoch;
  if(!scope||state.busy||typeof accepted!=="boolean"||!state.notice||
   (accepted?state.status!=="consent_required"||state.uncertain:!state.consentActive))return state;
  const notice=state.notice;emit({...state,busy:true,message:"Saving your consent choice…"});
  try{
   const r=await request(scope,version,"/account/nova-consent",{accepted,version:notice.version,digest:notice.digest});
   if(!r||!still(scope,version))return state;
   if(!r.ok||r.data?.status!==(accepted?"consented":"revoked")||r.data?.consentActive!==accepted)return held("Your consent change is unconfirmed. Check Nova access before doing anything else.",{notice,consentActive:state.consentActive});
   conversation=null;
   return emit({status:"unchecked",message:accepted?"Consent saved. Check Nova access to verify current availability.":"Consent withdrawn. Nova chat is disabled for this account.",notice,consentActive:accepted,uncertain:state.uncertain});
  }catch{if(!still(scope,version))return state;return held("Your consent change is unconfirmed. Check Nova access before doing anything else.",{notice,consentActive:state.consentActive});}
 }
 async function send(text){
  const scope=sync(),version=epoch;
  if(!scope||pendingSends.has(sessionKey(scope))||state.busy||state.status!=="ready"||state.uncertain||!state.consentActive||typeof text!=="string"||!text.trim()||text.length>6000)return state;
  const message=text.trim();let requestId;try{requestId=makeId();}catch{return held("Could not create a secure request. No chat was started.",{notice:state.notice,consentActive:state.consentActive});}
  if(typeof requestId!=="string"||!UUID.test(requestId))return held("Could not create a secure request. No chat was started.",{notice:state.notice,consentActive:state.consentActive});
  const req={persona:"nova",mode:"nova",messages:[{role:"user",content:message}],requestId:requestId.toLowerCase(),conversationId:conversation};
  pendingSends.add(sessionKey(scope));
  emit({...state,busy:true,message:"Waiting for Nova's verified reply…"});
  try{
   const r=await request(scope,version,"/chat",req,90000);
   if(!r||!still(scope,version)){uncertainSessions.add(sessionKey(scope));return state;}
   const p=r.data;
   if(!r.ok&&p?.identity==="nova"&&p.providerAttempted===false)return held(noAttempt,{notice:state.notice,consentActive:state.consentActive});
   if(!r.ok||p?.identity!=="nova"||p.speaker!=="Nova"||p.modelUsed!==true||p.model!==MODEL||p.source!=="supabase-nbl-foundation-runtime"||p.requestId!==req.requestId||
      !UUID.test(p.conversationId??"")||conversation&&p.conversationId!==conversation||typeof p.message!=="string"||!p.message.trim()||p.message.length>4096||
      !Array.isArray(p.sources)||p.sources.length||!Array.isArray(p.actions)||p.actions.length)return uncertain(scope,version);
   conversation=p.conversationId;
   return emit({...state,busy:false,message:"Nova replied. No social action was performed.",turns:[...state.turns,{role:"you",text:message},{role:"nova",text:p.message}].slice(-16)});
  }catch{return uncertain(scope,version);}finally{pendingSends.delete(sessionKey(scope));}
 }
 function clearView(){if(current&&pendingSends.has(sessionKey(current)))uncertainSessions.add(sessionKey(current));epoch++;conversation=null;current=null;emit({status:"unchecked",message:"Check Nova access when you're ready."});}
 return Object.freeze({sync,check,consent,send,clearView,get state(){return state;}});
}
// Mount only in the existing explicitly named Nova access panel. No automatic
// consent, status read, model call, post, external action or provider retry.
export function mountPulseNovaResident(host,{clientOptions={},surface="pulse"}={}){
 if(!host||host.dataset.nblNovaResident!=="held")return null;
 if(host.dataset.novaMounted==="true")return null;
 host.dataset.novaMounted="true";
 const d=host.ownerDocument;
 function el(tag,text){const n=d.createElement(tag);if(text!==undefined)n.textContent=text;return n;}
 const status=el("p","Check Nova access when you're ready.");status.setAttribute("role","status");status.setAttribute("aria-live","polite");
 const check=el("button","Check Nova access");check.type="button";
 const notice=el("div");notice.hidden=true;
 const disclosure=el("p");const agreement=el("label");const confirm=el("input");confirm.type="checkbox";agreement.append(confirm,d.createTextNode(" I read and agree to the Nova text notice."));
 const accept=el("button","Accept Nova text consent");accept.type="button";
 const revoke=el("button","Withdraw Nova text consent");revoke.type="button";notice.append(disclosure,agreement,accept,revoke);
 const chat=el("div");chat.hidden=true;
 const thread=el("div");thread.setAttribute("aria-live","polite");const input=el("textarea");input.id=surface==="nbl-ai"?"nblAiNovaText":"pulseNovaText";input.maxLength=6000;input.rows=3;const label=el("label","Ask Nova (text only)");label.htmlFor=input.id;
 const send=el("button","Send to Nova");send.type="button";chat.append(thread,label,input,send);
 const guide=el("p",surface==="nbl-ai"?"Nova text only. Creative equipment and social actions are not enabled here.":"Social actions remain separate and require your exact approval. No automatic posting, media generation or purchases.");
 host.replaceChildren(status,check,notice,chat,guide);
 let previousStatus=null;
 function paint(s){
  status.textContent=s.message;check.disabled=s.busy;
  notice.hidden=!s.notice;disclosure.textContent=s.notice?.text??"";
  agreement.hidden=s.status!=="consent_required";accept.hidden=agreement.hidden;accept.disabled=s.busy||!confirm.checked;
  revoke.hidden=!s.consentActive;revoke.disabled=s.busy;
  chat.hidden=s.status!=="ready"&&!s.turns.length;input.disabled=send.disabled=s.busy||s.status!=="ready"||s.uncertain;
  if(s.status!==previousStatus){confirm.checked=false;accept.disabled=true;}
  previousStatus=s.status;
  if(s.status==="unchecked"||s.status==="signed_out"){input.value="";}
  thread.replaceChildren(...s.turns.map(t=>el("p",(t.role==="nova"?"Nova: ":"You: ")+t.text)));
 }
 const client=createPulseNovaResident({...clientOptions,onChange:paint});
 confirm.addEventListener("change",()=>{accept.disabled=!confirm.checked||client.state.busy;});
 check.addEventListener("click",()=>void client.check());
 accept.addEventListener("click",()=>{if(confirm.checked)void client.consent(true);});
 revoke.addEventListener("click",()=>void client.consent(false));
 send.addEventListener("click",()=>{const text=input.value;if(!text.trim()||input.disabled)return;input.value="";void client.send(text);});
 let boundClerk=null;
 const sync=()=>{const clerk=globalThis.window?.Clerk;if(clerk&&clerk!==boundClerk&&typeof clerk.addListener==="function"){boundClerk=clerk;clerk.addListener(()=>{input.value="";client.sync();});}return client.sync();};const clear=()=>{input.value="";client.clearView();};
 d.addEventListener?.("visibilitychange",()=>{if(d.hidden)clear();else sync();});
 globalThis.addEventListener?.("pagehide",clear);
 if(surface==="pulse")d.addEventListener?.("pulse:view-change",e=>{if(e.detail?.view!=="mypulse")clear();else sync();});
 // If Clerk initializes after this module, the existing social shell DOM's
 // sign-in transition or a direct click still refreshes ownership.
 if(surface==="pulse"&&typeof MutationObserver!=="undefined"){const shell=d.querySelector("#socialApp");const handle=d.querySelector("#identityHandle");for(const node of [shell,handle])if(node)new MutationObserver(sync).observe(node,{attributes:true,attributeFilter:["hidden"],childList:true,characterData:true,subtree:node===handle});}
 sync();
 return client;
}
