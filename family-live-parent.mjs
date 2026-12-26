// Founder-only live adult permission UI. Server owns access, notice, email,
// receipt state and all operations. No child data, checkout, AI, or auto-send.
const ORIGIN="https://newbeansland.org";
const API="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-account";
const NOTICE_URL=ORIGIN+"/kidz-privacy.html",VERSION="nbl-kidz-storage-live-v1";
const hash=/^[a-f0-9]{64}$/,uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i,codeRE=/^[0-9]{6}$/;
const MESSAGES={FAMILY_LIVE_CLOSED:"Parent permission is not open yet.",FAMILY_PARENT_REQUIRED:"Sign in to your authorized adult account.",FAMILY_REAUTH_REQUIRED:"Sign out and sign back in to refresh adult verification, then check permission status.",FAMILY_CODE_INCORRECT:"That code was not accepted. Check status before trying again.",FAMILY_CODE_EXPIRED:"The code expired. Check status to request a new notice.",FAMILY_CODE_EXHAUSTED:"Attempts exhausted. Check status to request a new notice.",FAMILY_CONFIRM_NOT_READY:"Separate confirmation is not available yet.",FAMILY_CONSENT_REQUEST_EXISTS:"A permission request already exists. Check status; don't resend.",FAMILY_CONFIRM_IN_PROGRESS:"A confirmation is already processing. Check status.",FAMILY_CONSENT_UNAVAILABLE:"This step could not be confirmed. Check status before retrying."};
export function createLiveParentClient({origin,apiBase,getToken,fetcher=fetch}={}){
 if(origin!==ORIGIN||apiBase!==API||typeof getToken!=="function")return null;
 async function call(action,body){
  const token=await getToken();if(typeof token!=="string"||!token||/\s/.test(token))throw Error(MESSAGES.FAMILY_PARENT_REQUIRED);
  const r=await fetcher(API+"/family/live-consent/"+action,{method:"POST",credentials:"omit",redirect:"error",cache:"no-store",headers:{"Content-Type":"application/json",Authorization:"Bearer "+token},body:JSON.stringify(body)});
  const p=await r.json().catch(()=>null);
  if(!r.ok||p?.ok!==true)throw Error(MESSAGES[p?.code]||"This step was not confirmed. Check permission status.");
  return p;
 }
 return {status:()=>call("status",{}),start:(notice)=>call("start",{noticeVersion:notice.version,noticeDigest:notice.sha256,parentAttested:true}),consent:(id,code)=>call("consent",{challengeId:id,code,explicitConsent:true,parentAttested:true}),confirm:id=>call("confirm",{challengeId:id}),revoke:id=>call("revoke",{challengeId:id})};
}
export function validateLiveParentStatus(p){
 const n=p?.notice;
 if(p?.storageOnly!==true||p.childEnrollmentEnabled!==false||p.billingEnabled!==false||p.aiEnabled!==false||n?.version!==VERSION||n.url!==NOTICE_URL||!hash.test(n.sha256??""))return null;
 const stages=["none","reserved","notice-delivered","code-expired","attempts-exhausted","parent-consented","confirmation-in-flight","verified"];
 if(!stages.includes(p.stage)||(p.stage!=="none"&&!uuid.test(p.challengeId??"")))return null;
 return {stage:p.stage,challengeId:p.challengeId??null,freshUntil:Number.isSafeInteger(p.freshUntil)?p.freshUntil:null,confirmAfter:Number.isSafeInteger(p.confirmAfter)?p.confirmAfter:null,codeExpiresAt:Number.isSafeInteger(p.codeExpiresAt)?p.codeExpiresAt:null,attemptsRemaining:Number.isSafeInteger(p.attemptsRemaining)?p.attemptsRemaining:null,notice:n};
}
export function mountLiveParentPermission({root,client,clock=Date.now}={}){
 if(!root||!client)return false;
 const el=(tag,text)=>{const e=document.createElement(tag);if(text)e.textContent=text;return e;};
 const button=text=>{const e=el("button",text);e.type="button";return e;};
 const checkbox=text=>{const l=el("label"),input=el("input");input.type="checkbox";l.append(input,document.createTextNode(" "+text));return {l,input};};
 const disclosure=el("details"),title=el("summary","Parent permission"),panel=el("div"),intro=el("p","Optional saved learning progress. Child accounts, payments and AI are not enabled by this form."),message=el("p","Check your permission status."),check=button("Check permission status"),group=el("div"),link=el("a","Read the NBL Kidz privacy notice");
 disclosure.className="account-disclosure";panel.className="account-disclosure-body";root.classList?.add("disclosure-card");root.setAttribute("aria-label","Parent permission");message.setAttribute("role","status");link.href=NOTICE_URL;link.target="_blank";link.rel="noopener noreferrer";
 const guardian=checkbox("I am the parent or lawful guardian."),consent=checkbox("I consent to the specific internal saved-progress use described in the notice, not AI or public sharing.");
 const start=button("Send my six-digit code"),submit=button("Submit my permission"),confirm=button("Send separate confirmation"),revoke=button("Withdraw unused permission");
 const code=el("input");code.type="text";code.inputMode="numeric";code.maxLength=6;code.autocomplete="one-time-code";code.setAttribute("aria-label","Six-digit permission code");code.placeholder="Six digits";
 const controls=[guardian.l,start,code,consent.l,submit,confirm,revoke];
 group.append(link,el("br"),...controls);panel.append(intro,message,check,group);disclosure.append(title,panel);root.replaceChildren(disclosure);
 let state=null,busy=false,timer=null;
 function render(note){
  if(timer)clearTimeout(timer);group.hidden=state===null;check.disabled=busy;
  for(const c of controls)c.hidden=true;
  if(note)message.textContent=note;
  if(!state)return;
  const now=clock(),fresh=Number.isSafeInteger(state.freshUntil)&&state.freshUntil>now;
  if(fresh)timer=setTimeout(()=>render(),Math.max(20,state.freshUntil-now+20));
  if(state.stage==="parent-consented"&&state.confirmAfter>now){const delay=state.confirmAfter-now;const prior=timer; if(!fresh||delay<state.freshUntil-now){if(prior)clearTimeout(prior);timer=setTimeout(()=>render(),delay+20);}}
  if(["none","code-expired","attempts-exhausted"].includes(state.stage)){
   guardian.l.hidden=false;start.hidden=false;start.disabled=busy||!fresh||!guardian.input.checked;
  }else if(state.stage==="notice-delivered"){
   guardian.l.hidden=false;code.hidden=false;consent.l.hidden=false;submit.hidden=false;
   submit.disabled=busy||!fresh||!guardian.input.checked||!consent.input.checked||!codeRE.test(code.value);
  }else if(state.stage==="parent-consented"){
   confirm.hidden=false;confirm.disabled=busy||!fresh||!Number.isSafeInteger(state.confirmAfter)||now<state.confirmAfter;
  }
  if(state.challengeId&&["notice-delivered","code-expired","attempts-exhausted","parent-consented","verified"].includes(state.stage)){revoke.hidden=false;revoke.disabled=busy||!fresh;}
  if(note)return;
  if(state.stage==="verified"){message.textContent="Your permission is verified. No child account or charge has been created.";return;}
  if(!fresh){message.textContent="Sign out and sign back in to refresh adult verification. Your existing request is saved.";return;}
  if(state.stage==="parent-consented"){message.textContent=now>=state.confirmAfter?"Your first permission is recorded. Send the separate confirmation below.":"Separate confirmation available at "+new Date(state.confirmAfter).toLocaleTimeString()+".";return;}
  if(state.stage==="notice-delivered"){message.textContent="Enter the six-digit code from your verified adult inbox.";return;}
  if(["reserved","confirmation-in-flight"].includes(state.stage)){message.textContent="A request is processing. Check status; do not send it again.";return;}
  message.textContent="Review the notice and confirm you are the parent or lawful guardian.";
 }
 async function run(fn,{mutation=false}={}){
  if(busy)return;busy=true;render("Checking…");
  try{await fn();state=validateLiveParentStatus(await client.status());guardian.input.checked=false;consent.input.checked=false;code.value="";render(state?undefined:"Permission status not verified.");}
  catch(e){if(mutation)state=null;render(e.message||"The step could not be confirmed.");}
  finally{busy=false;render(message.textContent);}
 }
 guardian.input.onchange=()=>render();consent.input.onchange=()=>render();code.oninput=()=>render();
 check.onclick=()=>run(async()=>{});
 start.onclick=()=>{if(!start.disabled&&state)void run(()=>client.start(state.notice),{mutation:true});};
 submit.onclick=()=>{if(!submit.disabled&&state){const v=code.value;code.value="";void run(()=>client.consent(state.challengeId,v),{mutation:true});}};
 confirm.onclick=()=>{if(!confirm.disabled&&state)void run(()=>client.confirm(state.challengeId),{mutation:true});};
 revoke.onclick=()=>{if(!revoke.disabled&&state&&window.confirm("Withdraw this unused permission?"))void run(()=>client.revoke(state.challengeId),{mutation:true});};
 let started=false;disclosure.ontoggle=()=>{if(disclosure.open&&!started){started=true;void run(async()=>{});}};
 render();return true;
}
