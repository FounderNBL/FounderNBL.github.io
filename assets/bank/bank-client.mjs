const LIVE="https://tvypdakofcrlvnwporhh.supabase.co";
const messages={BANK_CLOSED:"The internal Account Center is not open.",FORBIDDEN:"Your NBL account does not have Account Center access.",BANK_UNAVAILABLE:"Account Center is temporarily unavailable.",INSUFFICIENT_BEANIES:"Not enough eligible Beanies to complete this move.",RECIPIENT_UNAVAILABLE:"That receiving code is unavailable.",CONFIRMATION_EXPIRED:"The review expired. Review the move again.",MOVES_DISABLED:"This type of move is not enabled.",TOO_MANY_REQUESTS:"Too many move requests. Try again later."};
export function createBankClient({url,token,fetchImpl=globalThis.fetch}){
 const base=new URL(url);if(base.origin!==LIVE||base.username||base.password)throw Error("Account Center endpoint unavailable.");
 async function call(name,data,signal){
  const bearer=await token();
  if(signal?.aborted)throw new DOMException("Aborted","AbortError");
  if(typeof bearer!=="string"||!bearer||/\s/.test(bearer))throw Error("Sign in to view your Account Center.");
  const endpoint=new URL("/functions/v1/nbl-bag",base), post=["bank_prepare_move","bank_confirm_move"].includes(name);
  if(!post){
   endpoint.searchParams.set("view",name);
   for(const [k,v] of Object.entries(data)) if(v)endpoint.searchParams.set(k,v);
  }
  const reply=await fetchImpl(endpoint.href,{method:post?"POST":"GET",cache:"no-store",redirect:"error",credentials:"omit",signal,
   headers:{Authorization:"Bearer "+bearer,Accept:"application/json",...(post?{"Content-Type":"application/json"}:{})},
   ...(post?{body:JSON.stringify({...data,action:name})}:{})});
  const obj=await reply.json().catch(()=>null);
  if(!reply.ok||obj?.ok!==true){
   const error=Error(Object.hasOwn(messages,obj?.code)?messages[obj.code]:"Account Center could not complete this request.");
   // Only a recognized terminal rejection from the exact confirm endpoint proves no post.
   // A timeout, malformed body, unknown status or prior ambiguous outcome still requires replay.
   const rejected={INSUFFICIENT_BEANIES:409,RECIPIENT_UNAVAILABLE:409,CONFIRMATION_EXPIRED:409,MOVES_DISABLED:403,WALLET_UNAVAILABLE:409,MOVE_NOT_FOUND:404,INVALID_REQUEST:400,FORBIDDEN:403,SIGN_IN_REQUIRED:401,IDEMPOTENCY_CONFLICT:409};
   if(name==="bank_confirm_move"&&typeof obj?.code==="string"&&Object.hasOwn(rejected,obj.code)&&reply.status===rejected[obj.code]){
    error.definitiveMoveRejection=true;
   }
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
  if(!reply.ok||result?.ok!==true){
   const error=Error("Beanies checkout is not available.");
   // The exact 409 is emitted before preparing a checkout. Other failures,
   // including a mismatched success payload, cannot establish non-creation.
   if(action==="beanies_topup_checkout"&&reply.status===409&&result?.ok===false&&result?.code==="QUOTE_CHANGED"){
    error.message="Beanies price changed. Review the new quote.";
    error.definitiveQuoteChanged=true;
   }
   throw error;
  }
  if(!validBeaniesQuote(result))throw Error("Beanies quote unavailable.");
  if(action==="beanies_topup_checkout"){
   if(result.amountCents!==data.expectedAmountCents||result.units!==data.expectedUnits||result.taxMode!==data.expectedTaxMode)
    throw Error("Checkout result did not match your confirmed quote. Retry the same request.");
   const url=new URL(result.checkoutUrl);
   if(url.origin!=="https://checkout.stripe.com"||url.username||url.password)throw Error("Secure checkout unavailable.");
  }
  return result;
 }
 return Object.freeze({
  beaniesQuote:s=>beanies("beanies_topup_quote",{},s),
  startBeaniesCheckout:(requestId,quote,s)=>beanies("beanies_topup_checkout",{requestId,expectedAmountCents:quote.amountCents,
   expectedUnits:quote.units,expectedTaxMode:quote.taxMode},s),
  status:s=>call("bank_status",{},s),
  company:s=>call("company",{},s),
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

export const validBeaniesQuote=q=>q&&Number.isSafeInteger(q.amountCents)&&q.amountCents>=500&&q.amountCents<=100000&&q.units===q.amountCents*3&&["none","exclusive"].includes(q.taxMode);
