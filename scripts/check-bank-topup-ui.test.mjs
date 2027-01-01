import {test} from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
import {createBankClient,validBeaniesQuote} from "../assets/bank/bank-client.mjs";
const offer={ok:true,amountCents:500,units:2000,taxMode:"none"},requestId="12345678-1234-1234-1234-1234567890ab";
const base="https://tvypdakofcrlvnwporhh.supabase.co";
const client=fetchImpl=>createBankClient({url:base,token:async()=>"fixture",fetchImpl});
test("held quote cannot present a purchasable balance",async()=>{
 const c=client(async(url,o)=>{assert.equal(url,base+"/functions/v1/nbl-billing-link");assert.equal(o.redirect,"error");assert.equal(JSON.parse(o.body).action,"beanies_topup_quote");return Response.json({ok:false,code:"BEANIES_CHECKOUT_HELD"},{status:423})});
 assert.equal(await c.beaniesQuote(),null);
});
test("only verified USD service-credit offer enables checkout, same request id and confirmed quote sent",async()=>{
 const calls=[];const c=client(async(url,o)=>{calls.push(JSON.parse(o.body));return Response.json({...offer,checkoutUrl:"https://checkout.stripe.com/c/pay/fixture"})});
 assert.ok(validBeaniesQuote(await c.beaniesQuote()));assert.equal(validBeaniesQuote({...offer,units:2001}),false);assert.equal(validBeaniesQuote({...offer,units:1500}),false);assert.equal(validBeaniesQuote({...offer,taxMode:"exclusive"}),false);
 await c.startBeaniesCheckout(requestId,offer);await c.startBeaniesCheckout(requestId,offer);
 assert.deepEqual(calls[1],calls[2]);assert.deepEqual(calls[1],{action:"beanies_topup_checkout",requestId,expectedAmountCents:500,expectedUnits:2000,expectedTaxMode:"none"});
});
test("changed offer, wrong host and sign-in scope abort cannot redirect",async()=>{
 for(const result of [{...offer,amountCents:600,units:2400,checkoutUrl:"https://checkout.stripe.com/c/pay/x"},{...offer,checkoutUrl:"https://checkout.stripe.com.invalid/c/pay/x"},{...offer,checkoutUrl:"https://fake@checkout.stripe.com/c/pay/x"}]){
 await assert.rejects(client(async()=>Response.json(result)).startBeaniesCheckout(requestId,offer));}
 const abort=new AbortController();abort.abort();let sent=false;
 await assert.rejects(client(async()=>{sent=true;return Response.json(offer)}).startBeaniesCheckout(requestId,offer,abort.signal));assert.equal(sent,false);
});
test("rendered Add stays disabled until a valid quote, resets on session change, and reuses one request on retry",()=>{
 const s=readFileSync(new URL("../assets/bank/bank-ui.mjs",import.meta.url),"utf8");
 assert.match(s,/el\("action-add"\)\.disabled=true;say\("action-add-note","Adding Beanies is not open yet\."\)/);
 assert.match(s,/if\(!validBeaniesQuote\(q\)\)\{s\.topupOffer=null;return;\}/);
 assert.match(s,/if\(!live\(s\)\|\|s\.topupQuoteRun!==run\)return;/);
 assert.match(s,/s\.topupRequestId=s\.topupRequestId\|\|crypto\.randomUUID\(\)/);
 assert.match(s,/if\(!confirm\("Buy "/);
 assert.match(s,/if\(!live\(s\)\)return;\r?\n  location\.href=r\.checkoutUrl/);
});
