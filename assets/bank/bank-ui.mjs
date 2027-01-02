import {createBankClient,count,labels,validConfirmation,validBeaniesQuote,validGetMoreQuote,possibleLowBalance,createOwnerActionJournal} from "./bank-client.mjs?v=20270102-resident-tax";
const el=id=>document.getElementById(id), say=(id,s)=>{el(id).textContent=s;};
const sayStatus=(text,state="")=>{const n=el("bank-status");n.textContent=text;if(state)n.dataset.state=state;else delete n.dataset.state;};
const equivalent=units=>{
 const racks=units/100;
 const rackText=(Number.isInteger(racks)?String(racks):racks.toFixed(2).replace(/0+$/,"").replace(/\.$/,""))+(racks===1?" Rack":" Racks");
 return rackText+" · NBL service units (noncash)";
};
const usageText=(value,privileged)=>privileged===true?"Unlimited":Number.isSafeInteger(value)?count(value):"—";
function showMembership(r){
 const m=r.membership&&typeof r.membership==="object"?r.membership:null;
 const v=r.vault&&typeof r.vault==="object"?r.vault:null;
 const trialRaw=m?.trialActive===true&&typeof m?.trialExpiresAt==="string"?m.trialExpiresAt:null;
 const trialEnd=trialRaw?Date.parse(trialRaw):NaN;
 const trialActive=Number.isFinite(trialEnd)&&trialEnd>Date.now();
 const privileged=m?.privileged===true&&!trialActive;
 say("membership-plan",privileged?"Founder Reserve":typeof m?.planLabel==="string"&&m.planLabel?m.planLabel:"—");
 el("membership-trial-row").hidden=!trialActive;
 if(trialActive)say("membership-trial",new Date(trialEnd).toLocaleString());
 else say("membership-trial","");
 const replies=m?(Number.isSafeInteger(m.repliesRemaining)?m.repliesRemaining:null):
   Number.isSafeInteger(v?.beansRepliesRemaining)?v.beansRepliesRemaining:null;
 say("membership-replies",usageText(replies,privileged));
 const credits=v?.studiosCreditsRemaining;
 el("membership-credits-row").hidden=!Number.isSafeInteger(credits);
 if(Number.isSafeInteger(credits))say("membership-credits",count(credits));
 say("membership-note",m?"Balances and entitlements come from your signed-in NBL account.":"Membership details are unavailable.");
 el("founder-customer-exit").hidden=m?.canExitCustomerMode!==true;
 return m?.privileged===true||m?.canExitCustomerMode===true;
}
const validCompanyReport=c=>c?.ok===true&&c.scope==="company"&&c.reportingOnly===true&&
 Number.isSafeInteger(c.bag?.walletCount)&&c.bag.walletCount>=0&&
 Number.isSafeInteger(c.bag?.ledgerEntryCount)&&c.bag.ledgerEntryCount>=0&&
 c.treasury?.status==="not_reconciled"&&c.treasury?.cashBalanceCents===null;
function setAccountView(view){
 accountView=view==="business"&&founderContext?"business":"personal";
 el("personal-view").hidden=accountView!=="personal";
 el("business-view").hidden=accountView!=="business";
 el("account-personal").setAttribute("aria-pressed",String(accountView==="personal"));
 el("account-business").setAttribute("aria-pressed",String(accountView==="business"));
}
function showCompanyReport(c,state=""){
 const valid=validCompanyReport(c);
 say("business-wallets",valid?count(c.bag.walletCount):"—");
 say("business-ledger",valid?count(c.bag.ledgerEntryCount):"—");
 say("business-treasury",valid?"Not reconciled":"—");
 say("business-cash","—");
 say("business-status",valid?"Reporting only. Treasury cash is not reconciled.":
  state==="loading"?"Loading company records…":"Company records are unavailable.");
 say("business-checked",valid?"Checked on this device "+new Date().toLocaleString()+".":"");
 el("business-view").setAttribute("aria-busy",String(state==="loading"));
 el("business-refresh").disabled=state==="loading";
 return valid;
}
function showAccountContext(founder){
 founderContext=founder===true;
 el("account-selector").hidden=!founderContext;
 el("bank-business").hidden=!founderContext;
 if(!founderContext){showCompanyReport(null);setAccountView("personal");}
}
// Company refreshes are scoped to the session and their own request sequence.
async function loadCompany(s,founderSignal){
 const companyRun=++companySequence;
 try{
  const c=await api(s).company(s.ab.signal);
  if(live(s)&&companyRun===companySequence&&c?.scope==="company"&&c.reportingOnly===true&&validCompanyReport(c)){
   showAccountContext(true);showCompanyReport(c);
  }else if(live(s)&&companyRun===companySequence){
   showAccountContext(founderSignal);
   if(founderSignal)showCompanyReport(null);
  }
 }catch{
  if(live(s)&&companyRun===companySequence){
   showAccountContext(founderSignal);
   if(founderSignal)showCompanyReport(null);
  }
 }
}
function refreshCompany(){
 if(!live(scope)||!founderContext)return;
 showCompanyReport(null,"loading");void loadCompany(scope,true);
}
const fm=el("move-form"), sf=el("statement-form");
let clerk,bridge,scope,prepared,listed,busy=false,sequence=0,receiptSequence=0,companySequence=0,founderContext=false,accountView="personal";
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
 scope?.ab.abort();scope=null;busy=false;listed=null;sequence++;receiptSequence++;companySequence++;resetConfirm();showAccountContext(false);
 for(const id of ["bank-business","bank-data","moves","bank-more","bank-receipt","receive-panel","vault-view","membership-trial-row","membership-credits-row","founder-customer-exit","legacy-starter","tab-vault"])el(id).hidden=true;
 for(const id of ["available","pending","savings","purchased","promotional","receiving","activity-status","move-status","bank-activity","bank-receipt","vault-balances","balance-equivalent","membership-trial","membership-credits"])say(id,"");
 say("membership-plan","—");say("membership-replies","—");say("membership-note","");say("membership-action-status","");
 el("action-save").disabled=true;el("action-transfer").disabled=true;
 el("action-add").disabled=true;say("action-add-note","Adding Beanies is not open yet.");
 resetOwnerActions();
 fm.reset();sf.reset();el("transfer-option").disabled=true;setFormLocked(false);el("bank-more").disabled=false;
}
const date=v=>Number.isFinite(Date.parse(v))?new Date(v).toLocaleString():"Date unavailable";
function caption(r){
 const kind=Object.hasOwn(labels,r.kind)?labels[r.kind]:
  typeof r.kind==="string"&&r.kind?r.kind.replaceAll("_"," "):"Credit activity";
 const parts=[kind];
 if(typeof r.bucket==="string"&&r.bucket)parts.push(r.bucket.replaceAll("_"," "));
 parts.push(date(r.createdAt),count(r.units)+" Beanies","Balance after: "+count(r.balanceAfterUnits));
 return parts.join(" · ");
}
function showRows(rows,append=false,filtered=false){
 const list=el("bank-activity");if(!append)list.replaceChildren();
 for(const r of Array.isArray(rows)?rows:[]){
  if(typeof r?.reference!=="string")continue;
  const li=document.createElement("li"),main=document.createElement("div"),
   title=document.createElement("strong"),meta=document.createElement("span"),
   amount=document.createElement("div"),balance=document.createElement("small"),
   button=document.createElement("button");
  main.className="activity-main";amount.className="activity-amount";meta.className="activity-meta";
  title.textContent=Object.hasOwn(labels,r.kind)?labels[r.kind]:
   typeof r.kind==="string"&&r.kind?r.kind.replaceAll("_"," "):"Credit activity";
  meta.textContent=[typeof r.bucket==="string"&&r.bucket?r.bucket.replaceAll("_"," "):null,
   date(r.createdAt)].filter(Boolean).join(" · ");
  amount.textContent=count(r.units)+" Beanies";
  balance.textContent="Balance after: "+count(r.balanceAfterUnits);
  amount.append(balance);main.append(title,meta);
  button.type="button";button.textContent="View receipt";
  button.setAttribute("aria-label","View receipt "+r.reference);
  button.addEventListener("click",()=>void showReceipt(r.reference));
  li.append(main,amount,button);list.append(li);
 }
 say("activity-status",list.children.length?"":filtered?
  "No transactions in this statement period.":
  "No transactions yet. Activity will appear here after your first Beanies move.");
}
async function showReceipt(id){
 const s=scope;if(!live(s))return;const run=++receiptSequence;
 el("bank-receipt").hidden=false;say("bank-receipt","Loading receipt…");
 try{
  const r=await api(s).receipt(id,s.ab.signal);if(!live(s)||run!==receiptSequence)return;
  if(r.transaction?.reference!==id)throw Error();
  const box=el("bank-receipt"),head=document.createElement("strong"),
   detail=document.createElement("p"),ref=document.createElement("code");
  head.textContent="Receipt";detail.textContent=caption(r.transaction);ref.textContent=id;
  box.replaceChildren(head,detail,ref);
 }catch{if(live(s)&&run===receiptSequence)say("bank-receipt","Receipt unavailable.");}
}
function setList(q,next){
 listed={...q,cursor:typeof next==="string"&&next?next:null};
 el("bank-more").hidden=!listed.cursor;el("bank-more").disabled=false;
}
async function load(s){
 if(!live(s))return;const run=++sequence;sayStatus("Loading your account…","loading");
 try{
  const r=await api(s).status(s.ab.signal);if(!live(s)||run!==sequence)return;
  const b=r.bank;if(!b||!Number.isSafeInteger(b.availableUnits)||!Number.isSafeInteger(b.savingsUnits))throw Error("Balances unavailable.");
  for(const k of ["available","pending","savings","purchased","promotional"])say(k,count(b[k+"Units"]));
  say("balance-equivalent",equivalent(b.availableUnits));
  el("action-save").disabled=b.movesEnabled!==true;
  el("action-transfer").disabled=b.movesEnabled!==true||b.transfersEnabled!==true;
  say("action-held-note",b.movesEnabled!==true?"Save and Transfer are not enabled yet.":
   b.transfersEnabled!==true?"Transfers are not enabled yet.":"");
  const founderSignal=showMembership(r);
  showAccountContext(founderSignal);
  if(founderSignal)showCompanyReport(null,"loading");
  void loadCompany(s,founderSignal);
  if(founderSignal&&new URLSearchParams(location.search).get("verifyBankProvider")==="1"){
   const box=document.getElementById("bank-provider-readiness");box.hidden=false;box.textContent="Checking Bank provider…";
   void api(s).providerReadiness(s.ab.signal).then(p=>{if(live(s)&&run===sequence)box.textContent="Bank provider: "+(p.priceVerified&&p.registrationVerified?"price and NY registration verified":"not verified")+"; checkout "+(p.checkoutEnabled?"on":"off")+", replies "+(p.basicEnabled?"on":"off")+", tax "+(p.taxEnabled?"on":"off")+". No payment made."}).catch(()=>{if(live(s)&&run===sequence)box.textContent="Bank provider readiness could not be verified; no payment made.";});
  }
  for(const button of document.querySelectorAll("[data-bank-billing-plan]"))
   button.disabled=typeof window.NBLBillingBridge?.checkout!=="function";
  el("membership-manage-billing").disabled=typeof window.NBLBillingBridge?.portal!=="function";
  void showLegacyStarter(s,run);
  void refreshBeaniesQuote(s);
  void refreshOwnerActions(s,b);
  const basic=r.basicReplies;
  say("beanies-basic-balance",Number.isSafeInteger(basic?.remaining)&&basic.remaining>=0?"Basic Beanies replies remaining: "+count(basic.remaining)+(basic.needsReview===true?" (support review required; remaining replies are preserved. Use Contact NBL support below with your Get More receipt. Do not buy another bundle to unlock them).":"."):"Basic reply balance is not available yet.");
  const canReceive=typeof b.recipientCode==="string"&&!!b.recipientCode;
  say("receiving",canReceive?b.recipientCode:"");el("receive-panel").hidden=!canReceive;el("bank-data").hidden=false;
  el("moves").hidden=b.movesEnabled!==true;el("transfer-option").disabled=b.transfersEnabled!==true;
  if(el("transfer-option").disabled&&fm.elements.kind.value==="transfer")fm.elements.kind.value="deposit";
  const v=r.vault;
  el("vault-view").hidden=!v||!(Number.isSafeInteger(v.beansRepliesRemaining)||Number.isSafeInteger(v.studiosCreditsRemaining));
  el("tab-vault").hidden=el("vault-view").hidden;
  say("vault-balances",v?"Beans replies: "+count(v.beansRepliesRemaining)+" · Get More replies: "+count(v.beansTopUpRepliesRemaining)+" · Studios credits: "+count(v.studiosCreditsRemaining):"");
  const tools=el("tool-usage");tools.replaceChildren();
  for(const item of Array.isArray(v?.tools)?v.tools:[]){
   if(typeof item?.label!=="string"||!item.label)continue;
   const li=document.createElement("li"),remaining=item.remaining===null?"Unlimited":count(item.remaining);
   li.textContent=item.label+": "+count(item.used)+" used · "+remaining+" remaining";tools.append(li);
  }
  showRecipient();showRows(r.transactions);setList({from:"",to:""},r.nextCursor);
  sayStatus(b.movesEnabled===true?"":"Balance and activity are available. Moves are not enabled.",b.movesEnabled===true?"":"closed");
 }catch(e){if(live(s)&&run===sequence){clear();const msg=e.message||"Account Center unavailable.";
   sayStatus(msg,/not open|does not have Account Center access/.test(msg)?"closed":"unavailable");}}
}
async function signedPost(url,body,s){
 const token=await bridge.getToken();
 if(!live(s)||typeof token!=="string"||!token)throw Error();
 const response=await fetch(url,{method:"POST",cache:"no-store",headers:{"Content-Type":"application/json",Accept:"application/json",Authorization:"Bearer "+token},body:JSON.stringify(body),credentials:"omit"});
 const result=await response.json().catch(()=>null);
 if(!response.ok)throw Error(result?.message||"Request unavailable.");
 return result;
}
async function showLegacyStarter(s,run){
 const box=el("legacy-starter"),button=el("legacy-starter-cancel");
 box.hidden=true;
 try{
  const state=await signedPost("https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-billing-link",{action:"starter_auto_status"},s);
  if(!live(s)||run!==sequence||!["pending","scheduled"].includes(state?.state))return;
  box.hidden=false;button.disabled=false;
  say("legacy-starter-status",state.state==="pending"
   ?"A legacy Starter card authorization is still pending. No charge has been made."
   :"A legacy Starter charge is scheduled. You can cancel it before the first charge.");
 }catch{if(live(s)&&run===sequence){box.hidden=true;say("legacy-starter-status","");}}
}
const beaniesPrice=q=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(q.amountCents/100);
async function refreshBeaniesQuote(s){
 if(!live(s)||s.topupBusy)return;
 const run=(s.topupQuoteRun||0)+1;s.topupQuoteRun=run;
 el("action-add").disabled=true;say("action-add-note","Adding Beanies is not open yet.");
 try{
  const q=await api(s).beaniesQuote(s.ab.signal);if(!live(s)||s.topupQuoteRun!==run)return;
  if(!validBeaniesQuote(q)){s.topupOffer=null;return;}
  if(!s.topupOffer||q.amountCents!==s.topupOffer.amountCents||q.units!==s.topupOffer.units||q.taxMode!==s.topupOffer.taxMode)s.topupRequestId=null;
  s.topupOffer=q;el("action-add").disabled=false;
  say("action-add-note",beaniesPrice(q)+" · "+count(q.units)+" Beanies"+(q.taxMode==="exclusive"?" + applicable tax":""));
 }catch{if(live(s)&&s.topupQuoteRun===run){s.topupOffer=null;el("action-add").disabled=true;}}
}
async function startBeaniesCheckout(){
 const s=scope,q=s?.topupOffer;if(!live(s)||s.topupBusy||el("action-add").disabled||!validBeaniesQuote(q))return;
 if(!confirm("Buy "+count(q.units)+" noncash NBL service credits for "+beaniesPrice(q)+"? I confirm I use NBL services in New York. No general cash-out or transfer; required refund rights preserved. Sales tax is calculated when you use the credits."))return;
 s.topupBusy=true;s.topupRequestId=s.topupRequestId||crypto.randomUUID();el("action-add").disabled=true;
 say("action-add-note","Preparing secure checkout…");
 try{
  const r=await api(s).startBeaniesCheckout(s.topupRequestId,q,s.ab.signal);
  if(!live(s))return;
  location.href=r.checkoutUrl;
 }catch(e){if(live(s)){say("action-add-note",e.message||"Checkout could not be verified. Retry the same request.");el("action-add").disabled=false;}}
 finally{if(live(s))s.topupBusy=false;}
}
function resetOwnerActions(){
 const readiness=el("bank-provider-readiness");if(readiness){readiness.hidden=true;readiness.textContent="";}
 el("beanies-tax-form").hidden=true;
 for(const k of ["line1","line2","city","zip"])el("beanies-tax-"+k).value="";
 el("beanies-tax-confirm").checked=false;
 say("beanies-tax-status","");

 say("beanies-basic-balance","Basic reply balance is not available yet.");
 el("get-more-credit").disabled=true;el("get-more-credit").textContent="Get More with Beanies";
 el("redemption-review").disabled=true;el("redemption-review").textContent="Request small-balance review";
 say("get-more-credit-status","Not available yet. An authorized quote is required.");
 say("redemption-review-status","Sign in for eligibility review. Contact support if this option is unavailable.");
}
function journal(s){
 if(!live(s))throw Error("Sign in to continue.");
 return s.ownerJournal||(s.ownerJournal=createOwnerActionJournal({storage:sessionStorage,scopeKey:s.key,randomUUID:()=>crypto.randomUUID()}));
}
function ownerQuoteLabel(q){
 const units=new Intl.NumberFormat("en-US").format(q.units);
 const money=c=>new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(c/100);
 return q.taxMode==="exclusive"?units+" purchased Beanies (service $9.99 + "+money(q.taxCents)+" tax = "+money(q.totalCents)+", "+q.state+") for 500 Basic text replies":units+" purchased Beanies for 500 Basic text replies";
}
function renderOwnerActions(s){
 if(!live(s))return;
 const buy=el("get-more-credit"),review=el("redemption-review");
 buy.disabled=true;review.disabled=true;
 try{
  const j=journal(s),pendingPurchase=j.pending("purchase"),pendingReview=j.pending("review");
  buy.textContent=pendingPurchase?"Check same purchase":"Get More with Beanies";
  review.textContent=pendingReview?"Check same review":"Request small-balance review";
  const canBuy=validGetMoreQuote(s.ownerQuote)&&Number.isSafeInteger(s.ownerBalance?.purchasedUnits)&&s.ownerBalance.purchasedUnits>=s.ownerQuote.units&&s.ownerBalance.savingsUnits===0;
  el("beanies-tax-form").hidden=!!pendingPurchase||!!pendingReview||validGetMoreQuote(s.ownerQuote)||!Number.isSafeInteger(s.ownerBalance?.purchasedUnits)||s.ownerBalance.purchasedUnits<3996||s.ownerBalance.savingsUnits!==0;
  el("beanies-tax-preview").disabled=!!s.taxBusy||!!s.ownerBusy;
  if(!s.ownerBusy){buy.disabled=!!pendingReview||!(pendingPurchase||canBuy);review.disabled=!!pendingPurchase||!(pendingReview||possibleLowBalance(s.ownerBalance));}
  say("get-more-credit-status",s.purchaseMessage||(pendingPurchase?"A prior purchase needs confirmation. Check that same request.":pendingReview?"A redemption review is already recorded.":canBuy?ownerQuoteLabel(s.ownerQuote)+". Confirm to continue.":validGetMoreQuote(s.ownerQuote)?"Not enough eligible purchased Beanies.":"Not available yet. An authorized quote is required."));
  say("redemption-review-status",s.reviewMessage||(pendingReview?"A prior review can be checked again. No new payout will be initiated.":pendingPurchase?"Check the existing purchase before requesting a review.":possibleLowBalance(s.ownerBalance)?"Request review of this qualifying-size balance; eligibility and amount are server-confirmed.":"No eligible-size purchased balance is shown. Contact support for an eligibility review."));
 }catch{
  say("get-more-credit-status","Request storage is unavailable. Contact NBL support before using credits.");
  say("redemption-review-status","Request storage is unavailable. Contact NBL support; no payout has been initiated.");
 }
}
async function refreshOwnerActions(s,b){
 if(!live(s))return;
 s.ownerBalance=b;s.ownerQuote=null;
 const run=(s.ownerRun||0)+1;s.ownerRun=run;
 renderOwnerActions(s);
 try{
  const q=await api(s).getMoreQuote(s.ab.signal);
  if(!live(s)||s.ownerRun!==run)return;
  s.ownerQuote=q;
 }catch{if(!live(s)||s.ownerRun!==run)return;s.ownerQuote=null;}
 renderOwnerActions(s);
}
async function quoteResidentTax(){
 const s=scope;if(!live(s)||s.taxBusy||el("beanies-tax-form").hidden||!el("beanies-tax-confirm").checked)return;
 const get=k=>el("beanies-tax-"+k).value.trim();
 const address={country:"US",state:"NY",postal_code:get("zip"),city:get("city"),line1:get("line1"),...(get("line2")?{line2:get("line2")}:{})};
 if(!address.city||!address.line1||!/^\d{5}(-\d{4})?$/.test(address.postal_code)){say("beanies-tax-status","Enter your complete current NY service address.");return;}
 // No localStorage or sessionStorage for the address. Keep the same request ID in this session if a response is lost.
 const key=JSON.stringify(address);
 if(s.taxAttempt?.key!==key||Date.now()-s.taxAttempt.created>300000)s.taxAttempt={key,id:crypto.randomUUID(),created:Date.now()};
 s.taxBusy=true;say("beanies-tax-status","Checking applicable tax…");renderOwnerActions(s);
 try{
  const q=await api(s).requestResidentTaxQuote(s.taxAttempt.id,address,s.ab.signal);if(!live(s))return;
  const result=await api(s).getMoreQuote(s.ab.signal);if(!live(s)||result.quoteId!==q.quoteId||result.state!=="NY")throw Error("Tax quote could not be verified.");
  s.ownerQuote=result;s.taxAttempt=null;
  for(const k of ["line1","line2","city","zip"])el("beanies-tax-"+k).value="";
  el("beanies-tax-confirm").checked=false;
  say("beanies-tax-status","Tax quote ready. Review the total before purchasing.");
 }catch(e){if(live(s))say("beanies-tax-status",e.message||"Tax quote unavailable; no purchase occurred.");}
 finally{if(live(s)){s.taxBusy=false;renderOwnerActions(s);}}
}
async function purchaseWithBeanies(){
 const s=scope;if(!live(s)||s.ownerBusy||el("get-more-credit").disabled)return;
 let j,id;
 try{
  j=journal(s);id=j.pending("purchase");
  if(j.pending("review"))return;
  if(!id&&(!validGetMoreQuote(s.ownerQuote)||!Number.isSafeInteger(s.ownerBalance?.purchasedUnits)||s.ownerBalance.purchasedUnits<s.ownerQuote.units||s.ownerBalance.savingsUnits!==0))return;
  if(!confirm(id?"Check this same purchase request? No second debit is intended.":"Use "+ownerQuoteLabel(s.ownerQuote)+"? This is a one-time use of your credits, not a card charge or membership change."))return;
  if(!live(s))return;
  id=j.begin("purchase",s.ownerQuote);
 }catch{if(live(s)){s.purchaseMessage="Request could not be saved. Contact NBL support.";renderOwnerActions(s);}return;}
 s.ownerBusy=true;s.purchaseMessage="Checking your purchase…";renderOwnerActions(s);
 try{
  const r=await api(s).purchaseGetMore(id,s.ab.signal,j.purchaseBinding());if(!live(s))return;
  s.purchaseMessage="Verified: 500 Basic replies added. Receipt "+r.receipt+"."+(r.taxReportPending?" Tax reporting is pending on our side; no further purchase is needed.":"");
  try{j.finishPurchase(id);}catch{s.purchaseMessage+=" Keep this receipt; contact support if the request remains listed.";}
  s.ownerQuote=null;s.ownerBalance=null;s.ownerRun=(s.ownerRun||0)+1;s.ownerBusy=false;renderOwnerActions(s);void load(s);
 }catch(e){if(live(s)){if(e.definitiveTaxRejection===true){try{j.finishPurchase(id);s.purchaseMessage="No purchase was made. Your tax quote expired; review the updated total.";s.ownerQuote=null;s.ownerBalance=null;s.ownerRun=(s.ownerRun||0)+1;void load(s);}catch{s.purchaseMessage="Quote rejection verified, but saved request needs support."}}
  else s.purchaseMessage=(e.message||"Purchase could not be confirmed.")+" Check the same request or contact support.";}}
 finally{if(live(s)){s.ownerBusy=false;renderOwnerActions(s);}}
}
async function requestSmallBalanceReview(){
 const s=scope;if(!live(s)||s.ownerBusy||el("redemption-review").disabled)return;
 let j,id;
 try{
  j=journal(s);id=j.pending("review");if(j.pending("purchase"))return;
  if(!id&&!possibleLowBalance(s.ownerBalance))return;
  if(!confirm(id?"Check this same small-balance review? No new payout will be initiated.":"Request NBL review of your qualifying unused purchased credits below $5? Eligibility and amount will be checked. This does not initiate a payout."))return;
  if(!live(s))return;id=j.begin("review");
 }catch{if(live(s)){s.reviewMessage="Request could not be saved. Contact NBL support.";renderOwnerActions(s);}return;}
 s.ownerBusy=true;s.reviewMessage="Checking your review request…";renderOwnerActions(s);
 try{
  const r=await api(s).requestStatutoryReview(id,s.ab.signal);if(!live(s))return;
  const amount=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"}).format(r.amountCents/100);
  s.reviewMessage=(r.state==="complete"?"Existing review marked complete":"Review request recorded")+" for "+amount+". No new payout initiated. Reference "+r.requestId+". Contact support for the outcome.";
  if(r.state==="complete"){
      try{j.finishReview(id);}catch{s.reviewMessage+=" Keep this reference; contact support if it remains listed.";}
      s.ownerQuote=null;s.ownerBalance=null;s.ownerRun=(s.ownerRun||0)+1;void load(s);
    }else s.ownerQuote=null;
  }catch(e){if(live(s)){
    if(e.definitiveReviewRejection===true){
      try{j.finishReview(id);s.reviewMessage="Review was not created: current purchased balance is not eligible. No payout initiated.";s.ownerQuote=null;s.ownerBalance=null;s.ownerRun=(s.ownerRun||0)+1;void load(s);}
      catch{s.reviewMessage="Review rejection was verified, but request storage could not be cleared. Contact support.";}
    }else s.reviewMessage=(e.message||"Review could not be confirmed.")+" Check this same request or contact NBL support. No payout confirmed.";
  }}
  finally{if(live(s)){s.ownerBusy=false;renderOwnerActions(s);}}
}
const checkout=async(plan,button)=>{
 const labels={nbl_basic:"NBL Basic at $24.99/month",nbl_plus:"NBL Plus at $40/month",founders_deluxe:"Founder’s Deluxe at $100/month",topup_500:"Get More replies at $9.99"};
 if(!labels[plan]||typeof window.NBLBillingBridge?.checkout!=="function")return;
 if(!confirm("Continue with "+labels[plan]+"?"))return;
 button.disabled=true;say("membership-action-status","Preparing secure Stripe checkout…");
 try{
  const result=await window.NBLBillingBridge.checkout(plan);
  if(result?.signInRequired){location.href=result.signInUrl;return;}
  if(!result?.destination)throw Error("Secure checkout is temporarily unavailable.");
  say("membership-action-status","Opening Stripe secure checkout…");location.href=result.destination;
 }catch(e){say("membership-action-status",e.message||"Secure checkout is temporarily unavailable.");button.disabled=false;}
};
async function statement(q,append){
 const s=scope;if(!live(s))return;
 if(q.from&&q.to&&q.from>q.to){say("activity-status","Choose a Through date on or after From.");return;}
 const run=++sequence;receiptSequence++;el("bank-receipt").hidden=true;say("bank-receipt","");
 el("bank-more").disabled=true;say("activity-status","Loading activity…");
 try{
  const r=await api(s).statement(q,s.ab.signal);if(!live(s)||run!==sequence)return;
  showRows(r.transactions,append,!!(q.from||q.to));setList({from:q.from,to:q.to},r.nextCursor);
 }catch(e){if(live(s)&&run===sequence)say("activity-status",e.message||"Activity unavailable.");}
 finally{if(live(s)&&run===sequence)el("bank-more").disabled=false;}
}
const goMove=kind=>{if(el("moves").hidden)return;fm.elements.kind.value=kind;showRecipient();
 el("moves").scrollIntoView({behavior:matchMedia("(prefers-reduced-motion: reduce)").matches?"auto":"smooth",block:"start"});fm.elements.units.focus({preventScroll:true});};
el("account-personal").addEventListener("click",()=>setAccountView("personal"));
el("account-business").addEventListener("click",()=>setAccountView("business"));
el("business-refresh").addEventListener("click",refreshCompany);
el("action-add").addEventListener("click",startBeaniesCheckout);
el("get-more-credit").addEventListener("click",purchaseWithBeanies);
el("beanies-tax-preview").addEventListener("click",quoteResidentTax);
el("redemption-review").addEventListener("click",requestSmallBalanceReview);
el("action-save").addEventListener("click",()=>goMove("deposit"));
el("action-transfer").addEventListener("click",()=>goMove("transfer"));
sf.addEventListener("submit",e=>{e.preventDefault();const d=new FormData(sf);void statement({from:d.get("from"),to:d.get("to")},false);});
el("bank-more").addEventListener("click",()=>{if(listed?.cursor)void statement(listed,true);});
el("bank-refresh").addEventListener("click",()=>{if(!busy&&!prepared?.ambiguous)void load(scope);});
for(const button of document.querySelectorAll("[data-bank-billing-plan]"))
 button.addEventListener("click",()=>void checkout(button.dataset.bankBillingPlan,button));
el("membership-manage-billing").addEventListener("click",async()=>{
 const button=el("membership-manage-billing");button.disabled=true;
 try{
  const result=await window.NBLBillingBridge?.portal?.();
  if(!result?.destination)throw Error("Secure billing is temporarily unavailable.");
  location.href=result.destination;
 }catch(e){say("membership-action-status",e.message||"Secure billing is temporarily unavailable.");button.disabled=false;}
});
el("founder-customer-exit").addEventListener("click",async()=>{
 const s=scope,button=el("founder-customer-exit");if(!live(s))return;
 button.disabled=true;
 try{
  if(typeof window.NBLBillingBridge?.exitFounderCustomerMode!=="function")throw Error("Founder customer mode cannot be changed.");
  await window.NBLBillingBridge.exitFounderCustomerMode();await load(s);
 }catch(e){say("membership-action-status",e.message||"Founder customer mode could not be changed.");button.disabled=false;}
});
el("legacy-starter-cancel").addEventListener("click",async()=>{
 const s=scope,button=el("legacy-starter-cancel");if(!live(s))return;
 button.disabled=true;say("legacy-starter-status","Canceling the scheduled legacy Starter charge…");
 try{
  const result=await signedPost("https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-billing-link",{action:"starter_auto_cancel"},s);
  say("legacy-starter-status",result?.state==="canceled"
   ?"The scheduled Starter charge was canceled. No charge will be made for that enrollment."
   :"No scheduled Starter charge remains.");
 }catch(e){say("legacy-starter-status",e.message||"The scheduled charge could not be canceled.");}
 finally{button.disabled=false;}
});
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
 }catch(e){
  if(live(s)){
   if(!p.ambiguous&&e?.definitiveMoveRejection===true){
    resetConfirm();
    say("move-status",e.message||"The move was declined. Review a new move.");
   }else{
    prepared={...p,ambiguous:true};el("bank-confirm").textContent="Check this move again";
    say("move-status","The outcome could not be verified. Check this same request; it cannot post twice.");
   }
  }
 }finally{if(live(s)){busy=false;setFormLocked(prepared?.ambiguous===true);el("bank-confirm").disabled=false;}}
});
function sync(force=false){
 const key=account();if(!force&&scope?.key===key)return;
 clear();if(!key){sayStatus("Sign in to see your Account Center records.","signed-out");return;}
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
