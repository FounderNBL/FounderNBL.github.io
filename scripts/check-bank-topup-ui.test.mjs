import {test} from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";
import {createBankClient,validBeaniesQuote} from "../assets/bank/bank-client.mjs";
const offer={ok:true,amountCents:500,units:1500,taxMode:"none"},requestId="12345678-1234-1234-1234-1234567890ab";
const base="https://tvypdakofcrlvnwporhh.supabase.co";
const client=fetchImpl=>createBankClient({url:base,token:async()=>"fixture",fetchImpl});
test("held quote cannot present a purchasable balance",async()=>{
 const c=client(async(url,o)=>{assert.equal(url,base+"/functions/v1/nbl-billing-link");assert.equal(o.redirect,"error");assert.equal(JSON.parse(o.body).action,"beanies_topup_quote");return Response.json({ok:false,code:"BEANIES_CHECKOUT_HELD"},{status:423})});
 assert.equal(await c.beaniesQuote(),null);
});
test("only verified USD service-credit offer enables checkout, same request id and confirmed quote sent",async()=>{
 const calls=[];const c=client(async(url,o)=>{calls.push(JSON.parse(o.body));return Response.json({...offer,checkoutUrl:"https://checkout.stripe.com/c/pay/fixture"})});
 assert.ok(validBeaniesQuote(await c.beaniesQuote()));assert.equal(validBeaniesQuote({...offer,units:1501}),false);
 await c.startBeaniesCheckout(requestId,offer);await c.startBeaniesCheckout(requestId,offer);
 assert.deepEqual(calls[1],calls[2]);assert.deepEqual(calls[1],{action:"beanies_topup_checkout",requestId,expectedAmountCents:500,expectedUnits:1500,expectedTaxMode:"none"});
});
test("changed offer, wrong host and sign-in scope abort cannot redirect",async()=>{
 for(const result of [{...offer,amountCents:600,units:1800,checkoutUrl:"https://checkout.stripe.com/c/pay/x"},{...offer,checkoutUrl:"https://checkout.stripe.com.invalid/c/pay/x"},{...offer,checkoutUrl:"https://fake@checkout.stripe.com/c/pay/x"}]){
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
 assert.match(s,/if\(!live\(s\)\)return;\n  location\.href=r\.checkoutUrl/);
});


const UI_PATH=new URL("../assets/bank/bank-ui.mjs",import.meta.url);

test("only exact 409 QUOTE_CHANGED is a definitive stale rejection",async()=>{
 for(const [status,code,definite] of [[409,"QUOTE_CHANGED",true],[503,"QUOTE_CHANGED",false],[409,"OTHER",false]]){
  await assert.rejects(client(async()=>Response.json({ok:false,code},{status})).startBeaniesCheckout(requestId,offer),e=>Boolean(e.definitiveQuoteChanged)===definite);
 }
 await assert.rejects(client(async()=>Response.json({...offer,amountCents:600,units:1800,checkoutUrl:"https://checkout.stripe.com/c/pay/x"})).startBeaniesCheckout(requestId,offer),e=>!e.definitiveQuoteChanged);
});
function uiHarness(source,quotes,attempts){
 const controls={"action-add":{disabled:false},"action-add-note":{textContent:""}};
 const callLog=[],confirmations=[],redirects=[];
 let scope={topupOffer:offer,ab:new AbortController()};
 const ids=["new-id-1","new-id-2"];let id=0;
 const factory=new Function("el","say","live","api","count","validBeaniesQuote","confirm","crypto","location",
  "let scope;"+source.slice(source.indexOf("const beaniesPrice="),source.indexOf("const checkout=async"))+
  ";return {setScope:s=>scope=s,refreshBeaniesQuote,startBeaniesCheckout};");
 const app=factory(k=>controls[k],(k,v)=>controls[k].textContent=v,s=>s===scope&&!s.ab.signal.aborted,()=>({
  beaniesQuote:async()=>{callLog.push(["quote"]);const result=quotes.shift();return typeof result==="function"?await result():result;},
  startBeaniesCheckout:async(id,q)=>{callLog.push(["checkout",id,q]);const result=attempts.shift();if(result instanceof Error)throw result;return result;}
 }),String,validBeaniesQuote,text=>{confirmations.push(text);return true;},{randomUUID:()=>ids[id++]},{set href(v){redirects.push(v)}});
 app.setScope(scope);
 return {app,controls,callLog,confirmations,redirects,current:()=>scope,switchAccount:()=>{scope.ab.abort();scope={topupOffer:null,ab:new AbortController()};app.setScope(scope);controls["action-add"].disabled=true;}};
}
const stale=()=>Object.assign(Error("stale"),{definitiveQuoteChanged:true});
test("first stale rejection fetches new owner quote and requires changed offer confirmation",async()=>{
 const h=uiHarness(readFileSync(UI_PATH,"utf8"),[{...offer,amountCents:600,units:1800,taxMode:"exclusive"}],[stale(),{checkoutUrl:"https://checkout.stripe.com/c/pay/fixture"}]);
 await h.app.startBeaniesCheckout();
 assert.deepEqual(h.callLog.map(x=>x[0]),["checkout","quote"]);assert.equal(h.redirects.length,0);
 assert.equal(h.controls["action-add"].disabled,false);assert.equal(h.confirmations.length,1);
 await h.app.startBeaniesCheckout();
 assert.match(h.confirmations[1],/1800.*\$6\.00.*tax/);
 assert.notEqual(h.callLog[0][1],h.callLog[2][1]);assert.equal(h.redirects.length,1);
});
test("stale rejection then held quote disables Add",async()=>{
 const h=uiHarness(readFileSync(UI_PATH,"utf8"),[null],[stale()]);
 await h.app.startBeaniesCheckout();
 assert.equal(h.controls["action-add"].disabled,true);assert.equal(h.current().topupOffer,null);
 assert.equal(h.redirects.length,0);
});
test("ambiguous response keeps exact request plus quote even through refresh; later stale does not start new checkout",async()=>{
 const h=uiHarness(readFileSync(UI_PATH,"utf8"),[{...offer,amountCents:600,units:1800}],[Error("network"),stale()]);
 await h.app.startBeaniesCheckout();await h.app.refreshBeaniesQuote(h.current());await h.app.startBeaniesCheckout();
 assert.deepEqual(h.callLog.map(x=>x[0]),["checkout","checkout"]);
 assert.deepEqual(h.callLog[0],h.callLog[1]);assert.equal(h.controls["action-add"].disabled,true);
 await h.app.refreshBeaniesQuote(h.current());assert.equal(h.callLog.length,2);assert.equal(h.redirects.length,0);
});
test("stale refresh response cannot affect a switched account",async()=>{
 let finish;
 const h=uiHarness(readFileSync(UI_PATH,"utf8"),[()=>new Promise(r=>finish=r)],[stale()]);
 const run=h.app.startBeaniesCheckout();for(let i=0;i<20&&!finish;i++)await new Promise(r=>setImmediate(r));assert.equal(typeof finish,"function");
 h.switchAccount();finish({...offer,amountCents:600,units:1800});await run;
 assert.equal(h.current().topupOffer,null);assert.equal(h.controls["action-add"].disabled,true);assert.equal(h.redirects.length,0);
});

test("identical fresh quote retains first request ID but requires confirmation again",async()=>{
 const h=uiHarness(readFileSync(UI_PATH,"utf8"),[offer],[stale(),{checkoutUrl:"https://checkout.stripe.com/c/pay/fixture"}]);
 await h.app.startBeaniesCheckout();await h.app.startBeaniesCheckout();
 assert.equal(h.confirmations.length,2);assert.deepEqual(h.callLog[0],h.callLog[2]);assert.equal(h.redirects.length,1);
});
