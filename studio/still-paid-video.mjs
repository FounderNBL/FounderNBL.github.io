// Still's protected video lane: authenticated server-issued consent/quote only.
// Never re-submit or silently fall back after the paid confirmation.
export const STILL_MODEL="muse_video_2_5";
export const STILL_ROUTE="runway-muse-video";
const POLICY="still-visual-v1",CAPABILITY="STUDIO.STILL";
const NOTICE="Still is an adult visual-generation service. You approve sending your prompt and any separately approved material to the selected provider for generation. You must have the rights to your inputs. Every paid creation requires its exact price confirmation. Your output is owner-only. You may withdraw visual consent to stop new requests and protected output access. Payment records may be retained for reconciliation, safety and legal obligations. No Kidz access.";
const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;
const sha=/^[0-9a-f]{64}$/;
async function exactNotice(s){
 if(s?.capability!==CAPABILITY||s?.policy!==POLICY||s.notice!==NOTICE||!sha.test(s.noticeDigest??""))throw Error("The current Still visual notice is unavailable.");
 const raw=await crypto.subtle.digest("SHA-256",new TextEncoder().encode(NOTICE));
 if(Array.from(new Uint8Array(raw),v=>v.toString(16).padStart(2,"0")).join("")!==s.noticeDigest)throw Error("The Still visual notice could not be verified.");
 return s;
}
export async function readStillMode(call){
 let s;
 try{s=await call("still_status",{});}catch(e){
  const p=e?.payload;
  // Explicit held mode is not a failed generation: existing production remains unchanged.
  // Any other denial or network failure stops; never fall back after protected submission.
  if(p?.ok===false&&p?.state==="held"&&p.capability===CAPABILITY&&p.policy===POLICY&&
     (p.reason==="still_host_adapters_unverified"||p.surface==="nova"&&p.route===STILL_ROUTE))return {mode:"legacy",status:p};
  throw e;
 }
 await exactNotice(s);
 if(s?.ok!==true||s.surface!=="nova"||s.route!==STILL_ROUTE||s.duration!==5||s.credits!==40||
    !["consented","consent_or_adult_verification_required"].includes(s.state))throw Error("Still is not ready for this video.");
 return {mode:"protected",status:s};
}
export async function createStillVideo(call,{status,prompt,reference="",ask,now=Date.now}){
 await exactNotice(status);
 if(status?.ok!==true||status.surface!=="nova"||status.route!==STILL_ROUTE||status.duration!==5||status.credits!==40||!["consented","consent_or_adult_verification_required"].includes(status.state))throw Error("Still is not ready for this video.");
 if(typeof prompt!=="string"||!prompt.trim()||prompt.trim().length>4000||reference)throw Error("This Still video route supports text only, up to 4,000 characters.");
 if(typeof ask!=="function")throw Error("Confirmation is required.");
 if(status.state!=="consented"){
  if(!await ask(NOTICE+"\n\nAccept Still visual consent?"))return {cancelled:true};
  let c;try{c=await call("still_consent",{noticeDigest:status.noticeDigest,accept:true});}catch(e){if(e?.payload?.state==="adult_verification_required")throw Error("Still needs independently verified adult access on your NBL account.");throw e;}
  if(c?.ok!==true||c.state!=="consented")throw Error("Still visual consent or verified adult access is required.");
 }
 const q=await call("still_quote",{prompt:prompt.trim()});
 if(q?.ok!==true||!uuid.test(q.quoteId??"")||!sha.test(q.digest??"")||q.route!==STILL_ROUTE||
    q.duration!==5||q.ratio!=="16:9"||q.credits!==40||!(Date.parse(q.expiresAt)>now()))throw Error("The current Still price could not be verified.");
 if(!await ask("Create this 5-second Muse Video 2 clip for exactly 40 Studio Credits? Confirm that you have the rights to the prompt/material and authorize this one generation."))return {cancelled:true};
 if(!(Date.parse(q.expiresAt)>now()))throw Error("The Still quote expired. Request a fresh quote; no generation was submitted.");
 let result;
 try{result=await call("still_confirm",{quoteId:q.quoteId,digest:q.digest,confirmCredits:40,rightsConfirmed:true});}
 catch(e){const p=e?.payload;if(uuid.test(p?.taskId??""))return {taskId:p.taskId,state:"uncertain"};throw Error("Still did not confirm submission. Do not retry automatically; check My Creations or contact support.");}
 if(!uuid.test(result?.taskId??""))throw Error("Still did not return a verified job. Do not retry automatically; check My Creations.");
 return {taskId:result.taskId,state:result.state==="accepted"?"accepted":"uncertain"};
}
export async function withdrawStillVisual(call,{ask}){
 const mode=await readStillMode(call);await exactNotice(mode.status);
 if(!await ask("Withdraw Still visual consent? New protected generations and access to protected outputs will stop."))return {cancelled:true};
 const r=await call("still_consent",{noticeDigest:mode.status.noticeDigest,accept:false});
 if(r?.ok!==true||r.state!=="revoked")throw Error("Withdrawal was not confirmed. Try again or contact support.");
 return {revoked:true};
}
