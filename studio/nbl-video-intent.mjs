// Existing NBL catalog quote and owner-bound recovery; no provider request, prompt or token storage.
const uuid=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function videoQuote(model,hasImage){
 if(model?.media_kind!=="video"||typeof model.model_key!=="string")return null;
 const base=model.studio_credit_cost,extra=hasImage?(model.reference_image_credit_cost??0):0;
 if(!Number.isSafeInteger(base)||base<1||!Number.isSafeInteger(extra)||extra<0||!Number.isSafeInteger(base+extra))return null;
 if(model.requires_start_image===true&&!hasImage)return null;
 return base+extra;
}
const hash=async(text,subtle=crypto.subtle)=>Array.from(new Uint8Array(await subtle.digest("SHA-256",new TextEncoder().encode(text))),v=>v.toString(16).padStart(2,"0")).join("");
export async function videoAttempt(owner,requestId,subtle=crypto.subtle){
 if(!/^user_[A-Za-z0-9]+$/.test(owner??"")||!uuid.test(requestId??""))throw Error("Invalid NBL video request.");
 const h=await hash("nbl-studios-runway:v1:"+owner+":"+requestId.toLowerCase(),subtle);
 return {requestId:requestId.toLowerCase(),taskId:[h.slice(0,8),h.slice(8,12),"5"+h.slice(13,16),"a"+h.slice(17,20),h.slice(20,32)].join("-"),key:"nbl-studio-pending-v1:"+await hash("nbl-studio-owner:"+owner,subtle)};
}
export function retainPendingVideo(storage,attempt){
 if(!storage||!uuid.test(attempt?.requestId??"")||!uuid.test(attempt?.taskId??"")||!/^nbl-studio-pending-v1:[a-f0-9]{64}$/.test(attempt?.key??""))throw Error("Video recovery storage unavailable.");
 storage.setItem(attempt.key,JSON.stringify({requestId:attempt.requestId,taskId:attempt.taskId}));
}
export function pendingVideo(storage,key){
 try{const p=JSON.parse(storage.getItem(key)||"null");return uuid.test(p?.requestId??"")&&uuid.test(p?.taskId??"")?p:null;}catch{return null;}
}
export function clearPendingVideo(storage,key,taskId){
 const p=pendingVideo(storage,key);if(p?.taskId===taskId)storage.removeItem(key);
}
export function definitelyNotSubmitted(reason){
 return ["prompt_required","model_required","model_not_available","start_image_required_for_model","invalid_prompt_image","muse_catalog_scope_invalid","use_google_studio_route","start_image_or_supported_model_required","studios_generation_not_configured","generation_configuration_invalid","video_confirmation_required","video_quote_changed","session_required","sign_in_required","still_funded_quote_required","insufficient_studio_credits"].includes(reason);
}
export function selectedHistoryKind(search){
 const a=new URLSearchParams(search).getAll("kind");return a.length===1&&["video","image","audio"].includes(a[0])?a[0]:null;
}
export function confirmedVideoBody({modelKey,promptText,promptImage,price,billingMode}){
 if(!Number.isSafeInteger(price)||price<1||!["studio","provider"].includes(billingMode)||typeof modelKey!=="string"||!promptText?.trim())throw Error("Verify the current video quote.");
 return {modelKey,promptText,...(promptImage?{promptImage}:{}),confirmCatalogCredits:price,billingMode,rightsConfirmed:true};
}
