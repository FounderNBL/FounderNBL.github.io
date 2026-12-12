import {createBankClient,count,labels,validConfirmation} from "./bank-client.mjs";
const el=id=>document.getElementById(id), say=(id,s)=>{el(id).textContent=s;};
const sayStatus=(text,state="")=>{const n=el("bank-status");n.textContent=text;if(state)n.dataset.state=state;else delete n.dataset.state;};
const equivalent=units=>{
 const racks=units/100,credit=(units*0.0025).toFixed(2);
 const rackText=(Number.isInteger(racks)?String(racks):racks.toFixed(2).replace(/0+$/,"").replace(/\.$/,""))+(racks===1?" Rack":" Racks");
 return rackText+" · $"+credit+" service credit (noncash)";
};
const usageText=(value,privileged)=>privileged===true?"Unlimited":Number.isSafeInteger(value)?count(value):"—";
// Membership card reads real backend data only: a server membership object on
// bank_status when CTO ships it, otherwise the existing billing meter bridge
// (same source as account.html), plus Vault credits from bank_status. Trial
// expiry shows only from a server timestamp; nothing is hardcoded.
const meterPlanLabel=meter=>{
 const key=String(meter?.planKey||"").toLowerCase();
 return key==="chat_plus"?"Legacy Beans membership":key==="beans"?"Beans":"Free";
};
function showMembership(r,meter=null){
 const m=r.membership&&typeof r.membership==="object"?r.membership:null;
 const v=r.vault&&typeof r.vault==="object"?r.vault:null;
 const trialRaw=typeof m?.trialExpiresAt==="string"?m.trialExpiresAt
  :typeof meter?.existingFreeTrial?.expiresAt==="string"?meter.existingFreeTrial.expiresAt:null;
 const trialEnd=trialRaw?Date.parse(trialRaw):NaN;
 const trialActive=Number.isFinite(trialEnd)&&trialEnd>Date.now();
 // Founder Reserve is private and post-trial only: a server membership object
 // is authoritative over the meter, and an active trial suppresses Reserve /
 // Unlimited even if an identity-based privileged flag is still present.
 const privileged=!trialActive&&(m?m.privileged===true:meter?.privileged===true);
 say("membership-plan",privileged?"Founder Reserve":typeof m?.planLabel==="string"&&m.planLabel?m.planLabel:meter?meterPlanLabel(meter):"—");
 el("membership-trial-row").hidden=!trialActive;
 if(trialActive)say("membership-trial",new Date(trialEnd).toLocaleString());
 const meterReplies=meter?(meter.totalReplyRemaining??meter.paidRemaining??meter.freeRemaining):null;
 const replies=Number.isSafeInteger(m?.repliesRemaining)?m.repliesRemaining
  :Number.isSafeInteger(meterReplies)?meterReplies:v?.beansRepliesRemaining;
 say("membership-replies",usageText(replies,privileged));
 const credits=v?.studiosCreditsRemaining;
 el("membership-credits-row").hidden=!Number.isSafeInteger(credits);
 if(Number.isSafeInteger(credits))say("membership-credits",count(credits));
 say("membership-note",m||meter?"":"Plan, trial and usage details live in Membership & billing.");
}
async function loadMeter(s,run){
 try{
  const billing=window.NBLBillingBridge;
  if(typeof billing?.meter!=="function")return null;
  const result=await billing.meter();
  if(!live(s)||run!==sequence||result?.signInRequired)return null;
  return result?.meter&&typeof result.meter==="object"?result.meter:null;
 }catch{return null;}
}
const fm=el("move-form"), sf=el("statement-form");
let clerk,bridge,scope,prepared,listed,busy=false,sequence=0,receiptSequence=0;
const account=()=>clerk?.isSignedIn&&clerk.user?.id&&clerk.session?.id?JSON.stringify([clerk.user.id,clerk.session.id]):"";
const live=s=>scope===s&&!!s?.key&&s.key===account()&&!s.ab.signal.aborted;
const api=s=>createBankClient({url:bridge.api,token:async()=>{if(!live(s))return null;const t=await bridge.getToken();return live(s)?t:null;}});
const setFormLocked=x=>{for(const f of fm.elements)f.disabled=x; if(!x)showRecipient();};
function showRecipient(){
 const on=fm.elements.kind.value==="transfer"&&!el("transfer-option").disabled;
 el("recipient-field").hidden=!on;fm.elements.recipient.disabled=!on||busy||prepared?.ambiguous===true;
 fm.elements.recipient.required=on; if(!on)fm.elements.recipient.value="";
}
function resetConfirm(){
 prepared=null;el("confirm-panel").hidden=true;el("bank-confirm").disabled=false;
 el("bank-confirm").textContent="Confirm move";el("bank-cancel").hidden=false;
 say("confirm-summary","");
}
function clear(){
 scope?.ab.abort();scope=null;busy=false;listed=null;sequence++;receiptSequence++;resetConfirm();
 for(const id of ["bank-business","bank-data","moves","bank-more","bank-receipt","receive-panel","vault-view","membership-trial-row","membership-credits-row"])el(id).hidden=true;
 for(const id of ["available","pending","savings","purchased","promotional","receiving","activity-status","move-status","bank-activity","bank-receipt","vault-balances","balance-equivalent","membership-trial","membership-credits"])say(id,"");
 say("membership-plan","—");say("membership-replies","—");say("membership-note","");
 el("action-save").disabled=true;el("action-transfer").disabled=true;
 fm.reset();sf.reset();el("transfer-option").disabled=true;setFormLocked(false);el("bank-more").disabled=false;
}
const date=v=>Number.isFinite(Date.parse(v))?new Date(v).toLocaleString():"Date unavailable";
const caption=r=>[Object.hasOwn(labels,r.kind)?labels[r.kind]:String(r.kind??"").replaceAll("_"," "),r.bucket,date(r.createdAt),
 count(r.units)+" Beanies","Balance after: "+count(r.balanceAfterUnits)].join(" · ");
function showRows(rows,append=false){
 const list=el("bank-activity");if(!append)list.replaceChildren();
 for(const r of Array.isArray(rows)?rows:[]){
  if(typeof r?.reference!=="string")continue;
  const li=document.createElement("li"),span=document.createElement("span"),button=document.createElement("button");
  span.textContent=caption(r);button.type="button";button.textContent="View receipt";
  button.setAttribute("aria-label","View receipt "+r.reference);
  button.addEventListener("click",()=>void showReceipt(r.reference));li.append(span,button);list.append(li);
 }
 say("activity-status",list.children.length?"":"No matching transactions.");
}
async function showReceipt(id){
 const s=scope;if(!live(s))return;const run=++receiptSequence;
 el("bank-receipt").hidden=false;say("bank-receipt","Loading receipt…");
 try{
  const r=await api(s).receipt(id,s.ab.signal);if(!live(s)||run!==receiptSequence)return;
  if(r.transaction?.reference!==id)throw Error();
  say("bank-receipt","Receipt "+id+" · "+caption(r.transaction));
 }catch{if(live(s)&&run===receiptSequence)say("bank-receipt","Receipt unavailable.");}
}
function setList(q,next){
 listed={...q,cursor:typeof next==="string"&&next?next:null};
 el("bank-more").hidden=!listed.cursor;el("bank-more").disabled=false;
}
async function load(s){
 if(!live(s))return;el("bank-business").hidden=true;const run=++sequence;sayStatus("Loading your account…","loading");
 try{
  const r=await api(s).status(s.ab.signal);if(!live(s)||run!==sequence)return;
  const b=r.bank;if(!b||!Number.isSafeInteger(b.availableUnits)||!Number.isSafeInteger(b.savingsUnits))throw Error("Balances unavailable.");
  for(const k of ["available","pending","savings","purchased","promotional"])say(k,count(b[k+"Units"]));
  say("balance-equivalent",equivalent(b.availableUnits));
  el("action-save").disabled=b.movesEnabled!==true;
  el("action-transfer").disabled=b.movesEnabled!==true||b.transfersEnabled!==true;
  showMembership(r);
  void loadMeter(s,run).then(meter=>{if(meter&&live(s)&&run===sequence)showMembership(r,meter);});
  void api(s).company(s.ab.signal).then(c=>{
   if(live(s)&&run===sequence&&c?.scope==="company"&&c.reportingOnly===true)el("bank-business").hidden=false;
  }).catch(()=>{});
  const canReceive=typeof b.recipientCode==="string"&&!!b.recipientCode;
  say("receiving",canReceive?b.recipientCode:"");el("receive-panel").hidden=!canReceive;el("bank-data").hidden=false;
  el("moves").hidden=b.movesEnabled!==true;el("transfer-option").disabled=b.transfersEnabled!==true;
  if(el("transfer-option").disabled&&fm.elements.kind.value==="transfer")fm.elements.kind.value="deposit";
  const v=r.vault;
  el("vault-view").hidden=!v||!(Number.isSafeInteger(v.beansRepliesRemaining)||Number.isSafeInteger(v.studiosCreditsRemaining));
  say("vault-balances",v?"Beans replies: "+count(v.beansRepliesRemaining)+" · Studios credits: "+count(v.studiosCreditsRemaining):"");
  showRecipient();showRows(r.transactions);setList({from:"",to:""},r.nextCursor);
  sayStatus(b.movesEnabled===true?"":"Balance and activity are available. Moves are not enabled.",b.movesEnabled===true?"":"closed");
 }catch(e){if(live(s)&&run===sequence){clear();const msg=e.message||"Bank unavailable.";
   sayStatus(msg,/not open|does not have Bank access/.test(msg)?"closed":"unavailable");}}
}
async function statement(q,append){
 const s=scope;if(!live(s))return;
 if(q.from&&q.to&&q.from>q.to){say("activity-status","Choose a Through date on or after From.");return;}
 const run=++sequence;receiptSequence++;el("bank-receipt").hidden=true;say("bank-receipt","");
 el("bank-more").disabled=true;say("activity-status","Loading activity…");
 try{
  const r=await api(s).statement(q,s.ab.signal);if(!live(s)||run!==sequence)return;
  showRows(r.transactions,append);setList({from:q.from,to:q.to},r.nextCursor);
 }catch(e){if(live(s)&&run===sequence)say("activity-status",e.message||"Activity unavailable.");}
 finally{if(live(s)&&run===sequence)el("bank-more").disabled=false;}
}
const goMove=kind=>{if(el("moves").hidden)return;fm.elements.kind.value=kind;showRecipient();
 el("moves").scrollIntoView({behavior:"smooth",block:"start"});fm.elements.units.focus({preventScroll:true});};
el("action-save").addEventListener("click",()=>goMove("deposit"));
el("action-transfer").addEventListener("click",()=>goMove("transfer"));
sf.addEventListener("submit",e=>{e.preventDefault();const d=new FormData(sf);void statement({from:d.get("from"),to:d.get("to")},false);});
el("bank-more").addEventListener("click",()=>{if(listed?.cursor)void statement(listed,true);});
el("bank-refresh").addEventListener("click",()=>{if(!busy&&!prepared?.ambiguous)void load(scope);});
fm.addEventListener("input",()=>{if(!busy&&!prepared?.ambiguous){resetConfirm();showRecipient();}});
fm.addEventListener("submit",async e=>{
 e.preventDefault();const s=scope;if(!live(s)||busy||prepared?.ambiguous||el("moves").hidden)return;
 const d=new FormData(fm),kind=d.get("kind"),units=Number(d.get("units")),recipient=String(d.get("recipient")||"").trim().toLowerCase();
 if(!Object.hasOwn(labels,kind)||!Number.isSafeInteger(units)||units<1||units>1000000||
  (kind==="transfer"&&(el("transfer-option").disabled||!/^[-a-f0-9]{36}$/.test(recipient)))){
  say("move-status","Enter a valid amount and receiving code.");return;
 }
 resetConfirm();const request={kind,units,recipient,requestId:crypto.randomUUID()};busy=true;setFormLocked(true);
 say("move-status","Preparing review…");
 try{
  const data=await api(s).prepare(request,s.ab.signal);if(!live(s))return;
  if(!validConfirmation(data.confirmation,request))throw Error("Review expired or details changed.");
  prepared=data.confirmation;
  say("confirm-summary",labels[kind]+": "+count(units)+" Beanies"+(kind==="transfer"?" to "+recipient:"")+".");
  el("confirm-panel").hidden=false;el("bank-confirm").focus();say("move-status","");
 }catch(e){if(live(s))say("move-status",e.message||"Move review unavailable.");}
 finally{if(live(s)){busy=false;setFormLocked(false);}}
});
el("bank-cancel").addEventListener("click",()=>{if(!busy&&!prepared?.ambiguous){resetConfirm();say("move-status","Move cancelled.");fm.querySelector("button").focus();}});
el("bank-confirm").addEventListener("click",async()=>{
 const s=scope,p=prepared;if(!live(s)||busy||!p||el("moves").hidden)return;
 if(!p.ambiguous&&Date.parse(p.expiresAt)<=Date.now()){resetConfirm();say("move-status","Review expired. Review the move again.");return;}
 busy=true;setFormLocked(true);el("bank-confirm").disabled=true;el("bank-cancel").hidden=true;
 say("move-status","Confirming move…");
 try{
  const r=await api(s).confirm(p.id,s.ab.signal);if(!live(s))return;
  if(typeof r.receipt?.reference!=="string"||r.receipt.kind!==p.kind||r.receipt.units!==p.units)throw Error();
  resetConfirm();say("move-status","Move confirmed. Receipt "+r.receipt.reference+".");await load(s);
 }catch{
  if(live(s)){prepared={...p,ambiguous:true};el("bank-confirm").textContent="Check this move again";
   say("move-status","The outcome could not be verified. Check this same request; it cannot post twice.");}
 }finally{if(live(s)){busy=false;setFormLocked(prepared?.ambiguous===true);el("bank-confirm").disabled=false;}}
});
function sync(force=false){
 const key=account();if(!force&&scope?.key===key)return;
 clear();if(!key){sayStatus("Sign in to see your Bank records.","signed-out");return;}
 scope={key,ab:new AbortController()};void load(scope);
}
addEventListener("pagehide",clear);addEventListener("pageshow",e=>{if(e.persisted&&clerk)sync(true);});
(async()=>{
 try{
  for(let i=0;i<60&&!window.NBLAccountBridge;i++)await new Promise(r=>setTimeout(r,100));
  bridge=window.NBLAccountBridge;if(typeof bridge?.getClerk!=="function"||typeof bridge.getToken!=="function")throw Error();
  clerk=await bridge.getClerk();if(typeof clerk?.addListener!=="function")throw Error();
  clerk.addListener(()=>sync());sync();
 }catch{clear();sayStatus("NBL sign-in is unavailable. Open your account to continue.","unavailable");}
})();
