const LIVE="https://tvypdakofcrlvnwporhh.supabase.co";
const messages={BANK_CLOSED:"The internal Account Center is not open.",FORBIDDEN:"Your NBL account does not have Account Center access.",BANK_UNAVAILABLE:"Account Center is temporarily unavailable.",INSUFFICIENT_BEANIES:"Not enough eligible Beanies to complete this move.",RECIPIENT_UNAVAILABLE:"That receiving code is unavailable.",CONFIRMATION_EXPIRED:"The review expired. Review the move again.",MOVES_DISABLED:"This type of move is not enabled.",TOO_MANY_REQUESTS:"Too many move requests. Try again later.",BEANIES_SERVICE_HELD:"Get More with Beanies is not available yet.",BEANIES_TAX_HELD:"Tax quote not available. Contact NBL support.",TAX_QUOTE_EXPIRED:"Your tax quote expired. Review the new total before purchasing.",BEANIES_RECEIPT_HELD:"Your purchased credits need review. Contact NBL support.",SUPPORT_REVIEW_REQUIRED:"Please contact NBL support to review these credits.",LOW_BALANCE_NOT_ELIGIBLE:"This balance needs eligibility review by NBL support.",EXISTING_REDEMPTION_REQUEST:"An existing redemption review needs support. No new payout was initiated."};
export function createBankClient({url,token,fetchImpl=globalThis.fetch}){
 const base=new URL(url);if(base.origin!==LIVE||base.username||base.password)throw Error("Account Center endpoint unavailable.");
 async function call(name,data,signal){
  const bearer=await token();
  if(signal?.aborted)throw new DOMException("Aborted","AbortError");
  if(typeof bearer!=="string"||!bearer||/\s/.test(bearer))throw Error("Sign in to view your Account Center.");
  const endpoint=new URL("/functions/v1/nbl-bag",base), residentTax=name==="resident_tax",post=residentTax||["bank_prepare_move","bank_confirm_move","bank_get_more_purchase","bank_statutory_redemption_request"].includes(name);
  if(residentTax)endpoint.searchParams.set("view","resident_tax");
  else if(!post){
   endpoint.searchParams.set("view",name);
   for(const [k,v] of Object.entries(data)) if(v)endpoint.searchParams.set(k,v);
  }
  const reply=await fetchImpl(endpoint.href,{method:post?"POST":"GET",cache:"no-store",redirect:"error",credentials:"omit",signal,
   headers:{Authorization:"Bearer "+bearer,Accept:"application/json",...(post?{"Content-Type":"application/json"}:{})},
   ...(post?{body:JSON.stringify(residentTax?data:{...data,action:name})}:{})});
  const obj=await reply.json().catch(()=>null);
  if(!reply.ok||obj?.ok!==true){
   const error=Error(Object.hasOwn(messages,obj?.code)?messages[obj.code]:"Account Center could not complete this request.");
   // Only a recognized terminal rejection from the exact confirm endpoint proves no post.
   // A timeout, malformed body, unknown status or prior ambiguous outcome still requires replay.
   const rejected={INSUFFICIENT_BEANIES:409,RECIPIENT_UNAVAILABLE:409,CONFIRMATION_EXPIRED:409,MOVES_DISABLED:403,WALLET_UNAVAILABLE:409,MOVE_NOT_FOUND:404,INVALID_REQUEST:400,FORBIDDEN:403,SIGN_IN_REQUIRED:401,IDEMPOTENCY_CONFLICT:409};
   if(name==="bank_confirm_move"&&typeof obj?.code==="string"&&Object.hasOwn(rejected,obj.code)&&reply.status===rejected[obj.code]){
    error.definitiveMoveRejection=true;
   }
   // No side effect is proved only by the exact server response bound to this UUID.
   if(name==="bank_statutory_redemption_request"&&reply.status===409&&obj?.code==="LOW_BALANCE_NOT_ELIGIBLE"&&obj.requestId===data.requestId&&obj.definitiveNoSideEffect===true)error.definitiveReviewRejection=true;
   if(name==="bank_get_more_purchase"&&reply.status===409&&obj?.code==="TAX_QUOTE_EXPIRED"&&obj.requestId===data.requestId&&obj.quoteId===data.quoteId&&obj.definitiveNoSideEffect===true)error.definitiveTaxRejection=true;
   throw error;
  }
  return obj;
 }
 async function beanies(action,data,signal){
  const bearer=await token();
  if(signal?.aborted)throw new DOMException("Aborted","AbortError");
  if(typeof bearer!=="string"||!bearer||/\s/.test(bearer))throw Error("Sign in to view your Account Center.");
  const endpoint=new URL("/functions/v1/nbl-billing-link",base);
  const reply=await fetchImpl(endpoint.href,{method:"POST",cache:"no-store",redirect:"error",credentials:"omit",signal,
   headers:{Authorization:"Bearer "+bearer,Accept:"application/json","Content-Type":"application/json"},body:JSON.stringify({...data,action})});
  const result=await reply.json().catch(()=>null);
  if(action==="beanies_topup_quote"&&reply.status===423&&result?.code==="BEANIES_CHECKOUT_HELD")return null;
  if(!reply.ok||result?.ok!==true)throw Error(result?.code==="QUOTE_CHANGED"?"Beanies price changed. Refresh your quote.":"Beanies checkout is not available.");
  if(!validBeaniesQuote(result))throw Error("Beanies quote unavailable.");
  if(action==="beanies_topup_checkout"){
   if(result.amountCents!==data.expectedAmountCents||result.units!==data.expectedUnits||result.taxMode!==data.expectedTaxMode||result.serviceRegion!==data.expectedServiceRegion)
    throw Error("Beanies price changed. Refresh your quote.");
   const url=new URL(result.checkoutUrl);
   if(url.origin!=="https://checkout.stripe.com"||url.username||url.password)throw Error("Secure checkout unavailable.");
  }
  return result;
 }
 return Object.freeze({
  requestResidentTaxQuote:async(quoteId,address,s)=>{
   if(!validOwnerRequestId(quoteId))throw Error("Invalid quote request.");
   const q=await call("resident_tax",{quoteId,address,confirmServiceAddress:true},s);
   if(q.quoteId!==quoteId||typeof q.replayed!=="boolean")throw Error("Quote could not be verified.");return q;
  },
  getMoreQuote:async s=>{const q=await call("bank_get_more_quote",{},s);if(!validGetMoreQuote(q))throw Error("Get More quote unavailable.");return {ok:true,offeringKey:q.offeringKey,amountCents:q.amountCents,units:q.units,replyUnits:q.replyUnits,replyMode:q.replyMode,taxMode:q.taxMode,...(q.taxMode==="exclusive"?{quoteId:q.quoteId,taxCents:q.taxCents,totalCents:q.totalCents,expiresAt:q.expiresAt,state:q.state}:{})};},
  purchaseGetMore:async(requestId,s,binding=null)=>{
   if(!validOwnerRequestId(requestId))throw Error("Invalid purchase request.");
   const units=binding?.units??3996,quoteId=binding?.quoteId;
   if(binding&&!validPurchaseBinding(binding))throw Error("Invalid saved purchase quote.");
   const r=await call("bank_get_more_purchase",{requestId,expectedUnits:units,...(quoteId?{quoteId}:{})},s);
   if(!validOwnerRequestId(r.receipt)||r.units!==units||(quoteId?r.quoteId!==quoteId:r.quoteId!==undefined)||r.replyUnits!==500||r.replyMode!=="basic"||typeof r.replayed!=="boolean")throw Error("Purchase receipt could not be verified. Check the same request.");
   return {ok:true,receipt:r.receipt,units,replyUnits:500,replyMode:"basic",replayed:r.replayed,...(quoteId?{quoteId,taxReportPending:r.taxReportPending===true}:{})};
  },
  requestStatutoryReview:async(requestId,s)=>{
   if(!validOwnerRequestId(requestId))throw Error("Invalid review request.");
   const r=await call("bank_statutory_redemption_request",{requestId},s);
   if(r.requestId!==requestId||!["review","complete"].includes(r.state)||!Number.isSafeInteger(r.amountCents)||r.amountCents<1||r.amountCents>=500||typeof r.replayed!=="boolean"||r.payoutInitiated!==false)throw Error("Review receipt could not be verified. Check the same request.");
   return {ok:true,requestId:r.requestId,state:r.state,amountCents:r.amountCents,replayed:r.replayed,payoutInitiated:false};
  },
  beaniesQuote:s=>beanies("beanies_topup_quote",{},s),
  startBeaniesCheckout:(requestId,quote,s)=>beanies("beanies_topup_checkout",{requestId,expectedAmountCents:quote.amountCents,
   expectedUnits:quote.units,expectedTaxMode:quote.taxMode,expectedServiceRegion:quote.serviceRegion,confirmServiceEligibility:true},s),
  status:s=>call("bank_status",{},s),
  company:s=>call("company",{},s),
  providerReadiness:s=>call("bank_provider_readiness",{},s),
  statement:({from,to,cursor},s)=>call("bank_statement",{from,to,cursor},s),
  receipt:(reference,s)=>call("bank_receipt",{reference},s),
  prepare:({kind,units,recipient,requestId},s)=>call("bank_prepare_move",{kind,units,...(kind==="transfer"?{recipient}:{}),requestId},s),
  confirm:(confirmationId,s)=>call("bank_confirm_move",{confirmationId},s)
 });
}
export const labels=Object.freeze({deposit:"Move to reserved credits",withdraw:"Move from reserved credits",transfer:"Internal transfer"});
export const count=n=>Number.isSafeInteger(n)?new Intl.NumberFormat("en-US").format(n):"Not tracked";
export const validConfirmation=(r,q)=>typeof r?.id==="string"&&r.kind===q.kind&&r.units===q.units&&
 (r.recipientCode??null)===(q.kind==="transfer"?q.recipient:null)&&Date.parse(r.expiresAt)>Date.now();

export const validBeaniesQuote=q=>q&&Number.isSafeInteger(q.amountCents)&&q.amountCents>=500&&q.amountCents<=100000&&q.units===q.amountCents*4&&q.taxMode==="none"&&q.serviceRegion==="US-NY";

export const validGetMoreQuote=q=>q?.ok===true&&q.offeringKey==="PACKAGE.CHAT.TOPUP_500"&&q.amountCents===999&&q.replyUnits===500&&q.replyMode==="basic"&&
 (q.taxMode==="none"?q.units===3996:q.taxMode==="exclusive"&&validPurchaseBinding(q)&&Number.isSafeInteger(q.taxCents)&&q.taxCents>=0&&q.taxCents<=10000&&q.totalCents===999+q.taxCents&&q.units===q.totalCents*4&&Number.isSafeInteger(q.expiresAt)&&q.expiresAt>Date.now()&&/^[A-Z]{2}$/.test(q.state));
const validPurchaseBinding=b=>b&&validOwnerRequestId(b.quoteId)&&Number.isSafeInteger(b.units)&&b.units>=3996&&b.units<=43996&&b.units%4===0;
export const validOwnerRequestId=id=>typeof id==="string"&&/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/.test(id);
export const possibleLowBalance=b=>Number.isSafeInteger(b?.purchasedUnits)&&b.purchasedUnits>0&&b.purchasedUnits<2000&&b.purchasedUnits%4===0&&b.savingsUnits===0;
// Store request UUIDs and, for tax quotes, immutable quote ID/unit total. Never tokens, addresses or balances.
// A failed storage operation prevents a new mutation, rather than creating an untrackable retry.
export function createOwnerActionJournal({storage,scopeKey,randomUUID}){
 if(typeof scopeKey!=="string"||!scopeKey)throw Error("Sign in to continue.");
 const key=kind=>{if(!["purchase","review"].includes(kind))throw Error("Invalid action.");return "nbl-bank-owner-request:v1:"+scopeKey+":"+kind;};
 function record(kind){
  const raw=storage.getItem(key(kind));if(raw===null)return null;
  if(validOwnerRequestId(raw))return {id:raw,binding:null};
  if(kind==="purchase"){try{const r=JSON.parse(raw);if(validOwnerRequestId(r.id)&&validPurchaseBinding(r.binding)&&Object.keys(r).length===2&&Object.keys(r.binding).length===2)return r;}catch{}}
  throw Error("Saved request could not be verified. Contact support.");
 }
 function pending(kind){return record(kind)?.id??null;}
 function purchaseBinding(){return record("purchase")?.binding??null;}
 function begin(kind,quote){const old=pending(kind);if(old)return old;const id=randomUUID();if(!validOwnerRequestId(id))throw Error("Request unavailable.");
  const binding=kind==="purchase"&&quote?.taxMode==="exclusive"?{quoteId:quote.quoteId,units:quote.units}:null;
  if(binding&&!validGetMoreQuote(quote))throw Error("Tax quote expired.");
  storage.setItem(key(kind),binding?JSON.stringify({id,binding}):id);if(pending(kind)!==id)throw Error("Request could not be saved. Contact support.");return id;
 }
 function finishPurchase(id){if(pending("purchase")!==id)throw Error("Purchase receipt does not match saved request.");storage.removeItem(key("purchase"));}
 function finishReview(id){if(pending("review")!==id)throw Error("Review receipt does not match saved request.");storage.removeItem(key("review"));}
 return Object.freeze({pending,begin,purchaseBinding,finishPurchase,finishReview});
}