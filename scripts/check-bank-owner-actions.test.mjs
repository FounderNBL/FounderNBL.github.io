import "./check-bank-resident-tax.test.mjs";
import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
import {createBankClient,validGetMoreQuote,possibleLowBalance,createOwnerActionJournal} from "../assets/bank/bank-client.mjs";
const id="11111111-1111-4111-8111-111111111111",id2="22222222-2222-4222-8222-222222222222",receipt="33333333-3333-4333-8333-333333333333";
const q={ok:true,offeringKey:"PACKAGE.CHAT.TOPUP_500",amountCents:999,units:3996,replyUnits:500,replyMode:"basic",taxMode:"none"};
const purchase={ok:true,receipt,units:3996,replyUnits:500,replyMode:"basic",replayed:false};
const review={ok:true,requestId:id,state:"review",amountCents:1,replayed:false,payoutInitiated:false};
const base="https://tvypdakofcrlvnwporhh.supabase.co";
function memory(){const m=new Map();return {getItem:k=>m.get(k)??null,setItem:(k,v)=>m.set(k,v),removeItem:k=>m.delete(k)};}
test("exact signed GET quote and POST actions use existing Bag endpoint, never caller owner/amount/payout",async()=>{
 const requests=[];
 const c=createBankClient({url:base,token:async()=>"fixture",fetchImpl:async(url,opts)=>{requests.push([url,opts]);const a=opts.body?JSON.parse(opts.body).action:null;return Response.json(a==="bank_get_more_purchase"?{...purchase,allocations:["private"]}:a==="bank_statutory_redemption_request"?{...review,private:"secret"}:{...q,providerCost:123});}});
 assert.deepEqual(await c.getMoreQuote(),q);
 assert.deepEqual(await c.purchaseGetMore(id),purchase);
 assert.deepEqual(await c.requestStatutoryReview(id),review);
 assert.equal(requests[0][0],base+"/functions/v1/nbl-bag?view=bank_get_more_quote");
 for(const [url,o] of requests){assert(url.startsWith(base+"/functions/v1/nbl-bag"));assert.equal(o.headers.Authorization,"Bearer fixture");assert.equal(o.credentials,"omit");assert.equal(o.redirect,"error");}
 assert.deepEqual(JSON.parse(requests[1][1].body),{requestId:id,expectedUnits:3996,action:"bank_get_more_purchase"});
 assert.deepEqual(JSON.parse(requests[2][1].body),{requestId:id,action:"bank_statutory_redemption_request"});
});
test("held, invalid amounts, mismatched review, payout flag and aborted scope fail closed",async()=>{
 for(const bad of [{...q,units:2997},{...q,taxMode:"exclusive"},{...q,replyUnits:501},{...q,replyMode:"general"},{...q,replyMode:undefined}])assert(!validGetMoreQuote(bad));
 for(const bad of [{...review,requestId:id2},{...review,payoutInitiated:true},{...review,amountCents:500},{...review,state:"paid"}]){
  const c=createBankClient({url:base,token:async()=>"fixture",fetchImpl:async()=>Response.json(bad)});
  await assert.rejects(c.requestStatutoryReview(id),/could not be verified/);
 }
 const c=createBankClient({url:base,token:async()=>"fixture",fetchImpl:async()=>Response.json({ok:false,code:"BEANIES_SERVICE_HELD"},{status:503})});
 await assert.rejects(c.getMoreQuote(),/not available yet/);
 let sent=false;const abort=new AbortController();abort.abort();const x=createBankClient({url:base,token:async()=>"fixture",fetchImpl:async()=>{sent=true;return Response.json(purchase)}});
 await assert.rejects(x.purchaseGetMore(id,abort.signal));assert.equal(sent,false);
});
test("session-bound journal persists ambiguous id across reload, isolates account/session, and never creates unsaved retry",()=>{
 const m=memory(),inScope=()=>createOwnerActionJournal({storage:m,scopeKey:"owner-A/session-1",randomUUID:()=>id});
 const j=inScope();assert.equal(j.pending("purchase"),null);assert.equal(j.begin("purchase"),id);assert.equal(inScope().begin("purchase"),id);
 const other=createOwnerActionJournal({storage:m,scopeKey:"owner-B/session-2",randomUUID:()=>id2});assert.equal(other.pending("purchase"),null);assert.equal(other.begin("purchase"),id2);
 assert.throws(()=>j.finishPurchase(id2));assert.equal(j.pending("purchase"),id);j.finishPurchase(id);assert.equal(j.pending("purchase"),null);assert.equal(other.pending("purchase"),id2);
 const blocked=createOwnerActionJournal({storage:{getItem:()=>null,setItem:()=>{}},scopeKey:"x",randomUUID:()=>id});assert.throws(()=>blocked.begin("review"),/could not be saved/);
});
test("low-balance display only qualifies an estimate; invalid or saved/mixed balance routes to support",()=>{
 for(const balance of [0,2000,3,NaN])assert(!possibleLowBalance({purchasedUnits:balance,savingsUnits:0}));
 assert(!possibleLowBalance({purchasedUnits:4,savingsUnits:1}));assert(possibleLowBalance({purchasedUnits:4,savingsUnits:0}));
});
const source=readFileSync(new URL("../assets/bank/bank-ui.mjs",import.meta.url),"utf8");
const html=readFileSync(new URL("../customer-bank.html",import.meta.url),"utf8");
const start=source.indexOf("function resetOwnerActions()"),end=source.indexOf("const checkout=async",start);assert(start>=0&&end>start);
function uiFixture(){
 const nodes=new Map(),el=k=>{if(!nodes.has(k))nodes.set(k,{disabled:true,textContent:""});return nodes.get(k);},say=(k,s)=>{el(k).textContent=s;};
 const s={key:"owner-A/session-1",ab:new AbortController()},state={active:s,confirm:true,loadCount:0,buyIds:[],reviewIds:[],quote:q};
 let counter=0;const sessionStorage=memory(),crypto={randomUUID:()=>counter++===0?id:id2};
 const api=()=>({getMoreQuote:async()=>{if(state.quote instanceof Error)throw state.quote;return state.quote;},purchaseGetMore:async k=>{state.buyIds.push(k);return state.buyHandler?state.buyHandler():purchase;},requestStatutoryReview:async k=>{state.reviewIds.push(k);return state.reviewHandler?state.reviewHandler():review;}});
 const f=new Function("el","say","live","api","sessionStorage","crypto","confirm","load","validGetMoreQuote","possibleLowBalance","createOwnerActionJournal","scope",
 source.slice(start,end)+";return {resetOwnerActions,refreshOwnerActions,purchaseWithBeanies,requestSmallBalanceReview};");
 const ui=f(el,say,x=>state.active===x,api,sessionStorage,crypto,()=>state.confirm,()=>state.loadCount++,validGetMoreQuote,possibleLowBalance,createOwnerActionJournal,s);
 ui.resetOwnerActions();return {ui,state,el,s};
}
test("actual owner UI holds initially, confirms once, reuses same ambiguous purchase, no stale quote double-click after success",async()=>{
 const f=uiFixture(),{ui,state,el,s}=f;assert(el("get-more-credit").disabled);assert(el("redemption-review").disabled);
 state.quote=Error("held");await ui.refreshOwnerActions(s,{purchasedUnits:4000,savingsUnits:0});assert(el("get-more-credit").disabled);
 state.quote=q;await ui.refreshOwnerActions(s,{purchasedUnits:4000,savingsUnits:0});assert.equal(el("get-more-credit").disabled,false);
 state.confirm=false;await ui.purchaseWithBeanies();assert.deepEqual(state.buyIds,[]);
 state.confirm=true;state.buyHandler=()=>{throw Error("timeout");};await ui.purchaseWithBeanies();assert.deepEqual(state.buyIds,[id]);assert.equal(el("get-more-credit").textContent,"Check same purchase");
 state.buyHandler=null;await ui.purchaseWithBeanies();assert.deepEqual(state.buyIds,[id,id]);assert.match(el("get-more-credit-status").textContent,/500 Basic replies added/);assert(el("get-more-credit").disabled);assert.equal(state.loadCount,1);
});
test("actual owner UI small-balance review keeps request, never claims payout, and discards late response after account switch",async()=>{
 const {ui,state,el,s}=uiFixture();await ui.refreshOwnerActions(s,{purchasedUnits:4,savingsUnits:0});assert.equal(el("redemption-review").disabled,false);
 await ui.requestSmallBalanceReview();assert.deepEqual(state.reviewIds,[id]);assert.match(el("redemption-review-status").textContent,/Review request recorded.*No new payout initiated/);
 state.reviewHandler=()=>({...review,state:"complete",replayed:true});await ui.requestSmallBalanceReview();assert.deepEqual(state.reviewIds,[id,id]);assert.match(el("redemption-review-status").textContent,/Existing review marked complete.*No new payout initiated/);
 assert.equal(el("redemption-review").textContent,"Request small-balance review");
 await ui.refreshOwnerActions(s,{purchasedUnits:4000,savingsUnits:0});assert.equal(el("get-more-credit").disabled,false);await ui.purchaseWithBeanies();assert.deepEqual(state.buyIds,[id2]);
 await ui.refreshOwnerActions(s,{purchasedUnits:4,savingsUnits:0});
 let resolve;state.reviewHandler=()=>new Promise(r=>resolve=r);const inflight=ui.requestSmallBalanceReview();await new Promise(r=>setTimeout(r,0));state.active=null;ui.resetOwnerActions();resolve(review);await inflight;assert.match(el("redemption-review-status").textContent,/Sign in/);assert(el("redemption-review").disabled);
});
test("markup starts held; no payment path or transfer/savings action added",()=>{
 for(const id of ["get-more-credit","redemption-review"])assert.match(html,new RegExp('id="'+id+'" disabled'));
 assert.match(html,/mailto:founder@newbeansland\.org/);assert.match(html,/does not initiate a payout/);
 assert.match(source,/resetOwnerActions\(\);/);assert.match(source,/if\(!live\(s\)\|\|s\.ownerRun!==run\)return/);
});

test("exact server review rejection is bound to the request; uncertain or mismatched rejection is never terminal",async()=>{
 for(const [data,status,terminal] of [
 [{code:"LOW_BALANCE_NOT_ELIGIBLE",requestId:id,definitiveNoSideEffect:true},409,true],
 [{code:"LOW_BALANCE_NOT_ELIGIBLE",requestId:id2,definitiveNoSideEffect:true},409,false],
 [{code:"LOW_BALANCE_NOT_ELIGIBLE",requestId:id},409,false],
 [{code:"SUPPORT_REVIEW_REQUIRED",requestId:id,definitiveNoSideEffect:true},409,false],
 [{code:"LOW_BALANCE_NOT_ELIGIBLE",requestId:id,definitiveNoSideEffect:true},503,false]]){
 const c=createBankClient({url:base,token:async()=>"fixture",fetchImpl:async()=>Response.json(data,{status})});
 await assert.rejects(c.requestStatutoryReview(id),e=>(e.definitiveReviewRejection===true)===terminal);
 }
});
test("actual review UI keeps ambiguous request; verified rejection clears it and enables a fresh funded purchase",async()=>{
 const {ui,state,el,s}=uiFixture();await ui.refreshOwnerActions(s,{purchasedUnits:4,savingsUnits:0});
 state.reviewHandler=()=>{throw Error("timeout");};await ui.requestSmallBalanceReview();assert.equal(el("redemption-review").textContent,"Check same review");
 await ui.refreshOwnerActions(s,{purchasedUnits:4000,savingsUnits:0});assert(el("get-more-credit").disabled);
 state.reviewHandler=()=>{throw Object.assign(Error("not eligible"),{definitiveReviewRejection:true});};await ui.requestSmallBalanceReview();
 assert.deepEqual(state.reviewIds,[id,id]);assert.equal(el("redemption-review").textContent,"Request small-balance review");assert.match(el("redemption-review-status").textContent,/Review was not created/);
 await ui.refreshOwnerActions(s,{purchasedUnits:4000,savingsUnits:0});assert.equal(el("get-more-credit").disabled,false);await ui.purchaseWithBeanies();assert.deepEqual(state.buyIds,[id2]);
});
test("exclusive sales tax quote is shown separately and bound to saved purchase on retry",async()=>{
 const quote={...q,taxMode:"exclusive",quoteId:id2,taxCents:89,totalCents:1088,units:4352,expiresAt:Date.now()+30000,state:"NY"};
 assert(validGetMoreQuote(quote));assert(!validGetMoreQuote({...quote,totalCents:999}));assert(!validGetMoreQuote({...quote,expiresAt:1}));
 const m=memory(),make=()=>createOwnerActionJournal({storage:m,scopeKey:"A",randomUUID:()=>id});
 assert.equal(make().begin("purchase",quote),id);assert.deepEqual(make().purchaseBinding(),{quoteId:id2,units:4352});
 const calls=[];const c=createBankClient({url:base,token:async()=>"fixture",fetchImpl:async(url,opts)=>{calls.push([url,opts]);return Response.json(opts.method==="GET"?quote:{...purchase,units:4352,quoteId:id2});}});
 assert.deepEqual(await c.getMoreQuote(),quote);assert.equal((await c.purchaseGetMore(id,undefined,make().purchaseBinding())).units,4352);
 assert.deepEqual(JSON.parse(calls[1][1].body),{requestId:id,expectedUnits:4352,quoteId:id2,action:"bank_get_more_purchase"});
 const expired=createBankClient({url:base,token:async()=>"fixture",fetchImpl:async()=>Response.json({code:"TAX_QUOTE_EXPIRED",requestId:id,quoteId:id2,definitiveNoSideEffect:true},{status:409})});
 await assert.rejects(expired.purchaseGetMore(id,undefined,make().purchaseBinding()),e=>e.definitiveTaxRejection===true);
 const {ui,state,el,s}=uiFixture();state.quote=quote;await ui.refreshOwnerActions(s,{purchasedUnits:4000,savingsUnits:0});assert(el("get-more-credit").disabled);
 await ui.refreshOwnerActions(s,{purchasedUnits:4352,savingsUnits:0});assert.equal(el("get-more-credit").disabled,false);assert.match(el("get-more-credit-status").textContent,/4,352.*service \$9\.99.*\$0\.89 tax.*\$10\.88/);
});
