// Founder-only UI for the existing official NBL Voice bridge. No provider key or voice ID in browser.
const ENDPOINT="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-voice";
export async function voiceRequest(token,action,fields={},fetchImpl=fetch){
  if(!token||!["founder_access","provider_status","founder_sample"].includes(action))throw Error("Voice access unavailable.");
  const response=await fetchImpl(ENDPOINT,{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+token},cache:"no-store",body:JSON.stringify({...fields,action})});
  if(!response.ok){const data=await response.json().catch(()=>({}));throw Error(({provider_balance_or_limit_reached:"ElevenLabs balance or limit reached.",provider_permission_denied:"ElevenLabs denied voice permission.",founder_required:"Founder access required.",provider_configuration_incomplete:"Official Beans voice configuration is incomplete."})[data.reason]||"Voice request unavailable ("+response.status+").");}
  if(action==="founder_sample"){if(!/^audio\/mpeg(?:;|$)/i.test(response.headers.get("content-type")||""))throw Error("Provider did not return MP3 audio.");const b=await response.blob();if(!b.size||b.size>2000000)throw Error("Invalid voice audio size.");return b;}
  return await response.json();
}
export function sampleFields(text,consent,rights){
  const value=String(text||"").trim();
  if(!value||Array.from(value).length>240||consent!==true||rights!==true)throw Error("Enter dialogue (up to 240 characters) and confirm rights and provider credits.");
  return {text:value,confirmPaidUsage:true};
}
async function mount(){
 const $=id=>document.getElementById(id),panel=$("studioVoiceBeats");
 if(!panel||new URL(location.href).searchParams.get("kind")!=="video")return;
 const status=$("studioVoiceStatus"),check=$("studioVoiceCheck"),generate=$("studioVoiceGenerate"),text=$("studioVoiceText"),rights=$("studioVoiceRights"),consent=$("studioVoiceConsent"),player=$("studioVoicePlayer"),download=$("studioVoiceDownload");
 const bridge=window.NBLAccountBridge;if(!bridge)return;
 let clerk;try{clerk=await bridge.getClerk();}catch{return;}if(!clerk)return;
 let owner="",epoch=0,enabled=false,busy=false,url=null;
 const account=()=>clerk.isSignedIn&&clerk.session?String(clerk.user?.id||clerk.session.user?.id||""):"";
 const current=(v,u)=>v===epoch&&u===account()&&!!u;
 const clear=()=>{if(url)URL.revokeObjectURL(url);url=null;player.pause();player.removeAttribute("src");player.load();player.hidden=true;download.removeAttribute("href");download.hidden=true;};
 const controls=()=>{generate.disabled=busy||!enabled||!rights.checked||!consent.checked||!text.value.trim();check.disabled=busy;};
 const getToken=async(u)=>{const token=await bridge.getToken();if(!token||u!==account())throw Error("Sign in again.");return token;};
 async function access(){const v=++epoch,u=owner=account();enabled=false;panel.hidden=true;clear();text.value="";rights.checked=false;consent.checked=false;controls();if(!u)return;try{const a=await voiceRequest(await getToken(u),"founder_access");if(!current(v,u)||a.founder!==true)return;panel.hidden=false;enabled=a.sampleEnabled===true;status.textContent=enabled?"Official Beans voice configured. Check provider credits before generating.":"Official voice is not enabled or configured. No provider request made.";controls();}catch{}}
 check.addEventListener("click",async()=>{if(busy)return;const v=epoch,u=owner;busy=true;controls();try{const t=await getToken(u),a=await voiceRequest(t,"founder_access");if(!current(v,u))return;enabled=a.sampleEnabled===true;const p=await voiceRequest(t,"provider_status");if(!current(v,u))return;const details=Object.entries(p).filter(([k,x])=>/tier|character|remaining|limit/i.test(k)&&["string","number","boolean"].includes(typeof x)).map(([k,x])=>k+": "+x);status.textContent=(enabled?"Voice configured. ":"Voice disabled or not configured. ")+(details.join(" · ")||"Provider account responded; balance details unavailable.");}catch(e){if(current(v,u))status.textContent=e.message;}finally{busy=false;controls();}});
 generate.addEventListener("click",async()=>{if(busy||!enabled)return;const v=epoch,u=owner;let fields;try{fields=sampleFields(text.value,consent.checked,rights.checked);}catch(e){status.textContent=e.message;return;}busy=true;consent.checked=false;controls();status.textContent="Submitting one approved voice request…";try{const b=await voiceRequest(await getToken(u),"founder_sample",fields);if(!current(v,u))return;clear();url=URL.createObjectURL(b);player.src=url;player.hidden=false;download.href=url;download.hidden=false;status.textContent="Beans dialogue ready. Download and add to VoiceBeats in VideoBeats.";}catch(e){if(current(v,u))status.textContent=e.message+" Check provider usage before manually retrying; no automatic retry.";}finally{busy=false;controls();}});
 for(const e of [text,rights,consent])e.addEventListener("input",controls);
 clerk.addListener?.(()=>{if(owner!==account())void access();});await access();
}
if(typeof document!=="undefined")void mount();
