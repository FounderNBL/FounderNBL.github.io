import {selectedHistoryKind} from "./nbl-video-intent.mjs";
// Private history uses existing NBL account and Studios wallet; no new generation.
const API="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-studios";
export function historyFocusId(search){
 const values=new URLSearchParams(search).getAll("job");
 const id=values.length===1?values[0]:"";
 return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(id)?id.toLowerCase():null;
}
export function outputActions(job,value){
 const playback=outputLink(job,value);
 if(job.kind!=="video"||!job.modelKey.startsWith("google_"))return {playback,download:null};
 const u=new URL(playback);
 if(u.searchParams.getAll("token").length!==1||!u.searchParams.get("token"))throw Error("Unverified Google output.");
 u.searchParams.set("download","nbl-studios-video.mp4");
 return {playback,download:u.href};
}
export async function creationRequest(token,action,fields={},fetchImpl=fetch){
 if(!token||!["wallet","my_creations","my_creation_status","still_job_status"].includes(action))throw Error("Sign in or select an existing creation.");
 const r=await fetchImpl(API,{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+token},cache:"no-store",body:JSON.stringify({...fields,action})});
 const v=await r.json().catch(()=>({}));if(!r.ok||v.ok!==true){const e=Error(v.reason==="job_not_found"?"No matching job for this account.":"Studios request unavailable ("+String(v.reason||r.status)+").");e.reason=v.reason;throw e;}return v;
}
export function outputLink(job,value){
 if(!job.modelKey.startsWith("google_"))throw Error("Use the owner-bound download for Runway output.");
 const u=new URL(value);if(u.protocol!=="https:"||u.username||u.password||u.port||u.hash||u.hostname!=="tvypdakofcrlvnwporhh.supabase.co"||!u.pathname.startsWith("/storage/v1/object/sign/nbl-studios-google-private/")||u.searchParams.getAll("token").length!==1||!u.searchParams.get("token"))throw Error("Unverified Google output.");
 return u.href;
}
export function displayBalance(wallet){const n=wallet?.balanceCredits;return typeof n==="number"&&Number.isSafeInteger(n)&&n>=0?String(n):"Unavailable";}
export async function mount(){
 const $=id=>document.getElementById(id),list=$("creationList"),balance=$("creationBalance"),account=$("creationAccount"),status=$("creationStatus"),refresh=$("creationRefresh"),more=$("creationMore"),sign=$("creationSign"),bridge=window.NBLAccountBridge;
 if(!bridge){account.textContent="Account connection unavailable. Refresh the page.";return;}
 let clerk;try{clerk=await bridge.getClerk();}catch{}if(!clerk){account.textContent="Sign-in service unavailable.";return;}
 const requestedJob=historyFocusId(window.location.search),requestedKind=selectedHistoryKind(window.location.search);
 if(requestedKind&&$("historyHeading"))$("historyHeading").textContent=requestedKind==="video"?"My Videos":requestedKind==="audio"?"My Audio":"My Images";
 if(requestedJob||requestedKind){
  const signIn=new URL("https://accounts.newbeansland.org/sign-in");
  const target=new URL("https://newbeansland.org/studio/my-creations.html");
  if(requestedJob)target.searchParams.set("job",requestedJob);
  if(requestedKind)target.searchParams.set("kind",requestedKind);
  signIn.searchParams.set("redirect_url",target.href);
  sign.href=signIn.href;
 }
 let owner="",epoch=0,next=null,loading=false,focusFound=false,delivery=null;
 const renderedJobs=new Set();
 const id=()=>clerk.isSignedIn&&clerk.session?String(clerk.user?.id||clerk.session.user?.id||""):"";
 const current=(v,u)=>v===epoch&&u===id()&&!!u;
 const token=async(u)=>{const t=await bridge.getToken();if(!t||u!==id())throw Error("Sign in again.");return t;};
 function node(tag,value){const el=document.createElement(tag);if(value!==undefined)el.textContent=value;return el;}
 async function updateWallet(v,u){try{const data=await creationRequest(await token(u),"wallet");if(current(v,u))balance.textContent=displayBalance(data.wallet);}catch{if(current(v,u))balance.textContent="Unavailable";}}
 function clearMedia(){for(const m of list.querySelectorAll("video,audio,img")){if(m.pause)m.pause();m.removeAttribute("src");if(m.load)m.load();}if(delivery)delivery.clearGeneratedOutput(list);else list.replaceChildren();}
 function render(job,v,u){
  if(!job||typeof job.taskId!=="string"||typeof job.modelKey!=="string")return;
  const key=job.taskId.toLowerCase();if(renderedJobs.has(key))return;renderedJobs.add(key);
  const box=node("article"),label=node("h3",job.modelKey.replace(/_/g," ")),meta=node("p",String(job.kind||"creation")+" · "+String(job.status||"unknown")+" · "+(job.createdAt?new Date(job.createdAt).toLocaleString():"Date unavailable")),message=node("p"),out=node("div"),button=node("button",job.status==="succeeded"?"Open / download result":"Check existing job");button.type="button";message.setAttribute("role","status");box.className="panel";box.append(label,meta);
  if(!["failed","refunded","canceled"].includes(job.status)){box.append(button,message,out);button.addEventListener("click",async()=>{if(!current(v,u)||button.disabled)return;button.disabled=true;message.textContent="Checking existing job…";try{let data,still=false;try{data=await creationRequest(await token(u),"my_creation_status",{taskId:job.taskId});}catch(e){if(e.reason!=="still_receipt_route_required")throw e;still=true;data=await creationRequest(await token(u),"still_job_status",{taskId:job.taskId});data={...data,status:data.state};}if(!current(v,u))return;message.textContent=String(data.status||"Status unavailable");if(data.status==="succeeded"&&!job.modelKey.startsWith("google_")&&["image","video"].includes(job.kind)){delivery=await import("/studio/still-save-generated.mjs?v=20261229-still-funded");if(!current(v,u))return;const valid=()=>current(v,u)&&list.contains(box);await delivery.renderOwnedStudioResult(out,{taskId:job.taskId,kind:job.kind,getToken:()=>token(u),isCurrent:valid,downloadAction:still?"still_download":"my_creation_download"});if(!valid())return;button.textContent="Refresh existing download";}else if(data.outputUrl&&data.status==="succeeded"&&job.modelKey.startsWith("google_")){const links=outputActions(job,data.outputUrl),href=links.playback;out.replaceChildren();const m=node(job.kind==="image"?"img":job.kind==="audio"?"audio":"video");m.src=href;if(m.tagName!=="IMG"){m.controls=true;m.preload="metadata";}else m.alt="Saved creation";const a=node("a","Open / save file");a.href=href;a.target="_blank";a.rel="noopener noreferrer";out.append(m,a);if(["image","video"].includes(job.kind)){const valid=()=>current(v,u)&&out.contains(a);void import("/studio/still-save-generated.mjs?v=20261229-still-funded").then(s=>{if(valid())s.attachGeneratedSave(out,a,href,job.kind,{ownerDownload:()=>s.fetchOwnedStudioOutput(job.taskId,()=>token(u),valid),isCurrent:valid});}).catch(()=>{});}if(links.download){const save=node("a","Download MP4");save.href=links.download;save.download="nbl-studios-video.mp4";save.rel="noreferrer";out.append(save);}button.textContent="Refresh output link";}await updateWallet(v,u);}catch(e){if(current(v,u))message.textContent=e.message+" — refresh history to see current status.";}finally{if(current(v,u))button.disabled=false;}});}
  list.append(box);
  if(!focusFound&&requestedJob&&job.taskId.toLowerCase()===requestedJob){
   focusFound=true;box.tabIndex=-1;box.focus();
  }
 }
 async function load(v,u,offset){
  if(!current(v,u)||loading)return;loading=true;refresh.disabled=true;more.hidden=true;status.textContent="Loading saved jobs…";
  try{
   const focus=offset===0?requestedJob:null;
   const data=await creationRequest(await token(u),"my_creations",{offset,...(focus?{focusTaskId:focus}:{}),...(requestedKind?{kind:requestedKind}:{})});
   if(!current(v,u))return;
   if(requestedKind&&data.kindFilter!==requestedKind)throw Error("Filtered video history is not released yet. Open All Creations.");
   const jobs=Array.isArray(data.jobs)?data.jobs:[];jobs.filter(job=>!requestedKind||job.kind===requestedKind).forEach(job=>render(job,v,u));
   if(focus&&!focusFound&&(!requestedKind||data.focusJob?.kind===requestedKind)&&typeof data.focusJob?.taskId==="string"&&data.focusJob.taskId.toLowerCase()===focus)render(data.focusJob,v,u);
   next=Number.isSafeInteger(data.nextOffset)?data.nextOffset:null;
   status.textContent=focus&&!focusFound?"Requested creation not found for this account.":list.children.length?"Showing your saved jobs.":"No saved creations yet.";
   more.hidden=next===null;
  }catch(e){if(current(v,u)){status.textContent=e.message;more.hidden=next===null;}}
  finally{if(current(v,u)){loading=false;refresh.disabled=false;}}
 }
 async function reset(){const v=++epoch,u=owner=id();next=null;loading=false;focusFound=false;renderedJobs.clear();clearMedia();balance.textContent="—";status.textContent="";refresh.hidden=!u;refresh.disabled=false;more.hidden=true;sign.hidden=!!u;account.textContent=u?"Signed in. Your creations are private to this account.":"Sign in to view your creations.";if(u)await Promise.all([load(v,u,0),updateWallet(v,u)]);}
 refresh.addEventListener("click",()=>void reset());more.addEventListener("click",()=>{if(next!==null)void load(epoch,owner,next);});clerk.addListener?.(()=>{if(owner!==id())void reset();});await reset();
}
if(typeof document!=="undefined")void mount();

