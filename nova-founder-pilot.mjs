// Explicit, opt-in one-turn web acceptance for the already-authorized resident pilot.
// The live account summary + canonical Core gateway remain the authority, not URL or client.
const CORE="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-core";
export const NOVA_TEST_TEXT="Red, yellow, purple, Mike and a microphone. I have a half-formed creative idea. Connect these fragments into one possible concept, but do not assume Mike is a real person or that I decided anything yet.";
const mounted=new WeakSet();
export function novaPilotEligible(summary){
 const b=summary?.assistantCapabilities?.beans, n=summary?.assistantCapabilities?.nova;
 return b?.eligible===true&&b?.provider==="OpenAI"&&n?.eligible===true&&n?.provider==="Meta"&&n?.providerDispatch===true&&n?.mode==="restricted-adult-text";
}
export async function sendNovaPilot({subject,currentSubject,token,fetcher=fetch,requestId=()=>crypto.randomUUID()}){
 if(!subject||currentSubject()!==subject)throw Error("Nova pilot requires the original signed-in account.");
 const t=await token();
 if(!t||currentSubject()!==subject)throw Error("Nova pilot account changed; no request was sent.");
 const id=requestId();
 const response=await fetcher(CORE+"/chat",{method:"POST",headers:{Authorization:"Bearer "+t,"Content-Type":"application/json",Accept:"application/json"},body:JSON.stringify({mode:"beans",persona:"nova",messages:[{role:"user",content:NOVA_TEST_TEXT}],requestId:id}),cache:"no-store",redirect:"error"});
 const payload=await response.json().catch(()=>null);
 if(currentSubject()!==subject)throw Error("Account changed. No response will be displayed or retried.");
 if(!response.ok||payload?.identity!=="nova"||payload?.modelUsed!==true||payload?.model!=="muse-ember-1.1"||payload?.requestId!==id||typeof payload?.message!=="string"||!payload.message.trim())
  throw Error("Nova reply not confirmed ("+String(payload?.code||response.status).slice(0,100)+"). No automatic retry.");
 return {reply:payload.message,requestId:id};
}
export function mountNovaFounderPilot({root,summary,subject,currentSubject,token}){
 if(!root)return;
 if(!novaPilotEligible(summary)||!subject||currentSubject()!==subject){root.classList.add("hidden");return}
 if(mounted.has(root))return;
 mounted.add(root);
 const button=root.querySelector("#novaPilotSend"),result=root.querySelector("#novaPilotResult");
 if(!button||!result)return;
 root.classList.remove("hidden");button.disabled=false;
 let attempted=false;
 button.onclick=async()=>{
  if(attempted||currentSubject()!==subject)return;
  attempted=true;button.disabled=true;result.textContent="Sending one approved synthetic Nova turn…";
  try{const r=await sendNovaPilot({subject,currentSubject,token});result.textContent="Nova: "+r.reply+"\nVerified model response · "+r.requestId;}
  catch(e){result.textContent=String(e?.message||"Nova reply unconfirmed. No automatic retry.")}
 };
}
