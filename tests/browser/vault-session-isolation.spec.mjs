import {test, expect} from "@playwright/test";

const fakeClerk=String.raw`
(()=>{
 let active=null;
 const listeners=[];
 const session={getToken:async()=>active?"fixture-token-"+active:null};
 window.Clerk={
  load:async()=>{},
  addListener:fn=>{listeners.push(fn);return ()=>{};},
  get isSignedIn(){return Boolean(active);},
  get session(){return active?{...session,id:"session-"+active}:null;},
  get user(){return active?{id:active}:null;}
 };
 window.__BANK_CLERK={setIdentity:id=>{active=id;listeners.forEach(fn=>fn());}};
})();
`;

const own=n=>({ok:true,bank:{
 availableUnits:n,savingsUnits:0,pendingUnits:null,purchasedUnits:n,promotionalUnits:0,
 movesEnabled:false,transfersEnabled:false
},membership:{
 privileged:false,planLabel:"Seven-day free trial",trialActive:true,
 trialExpiresAt:new Date(Date.now()+86400000).toISOString(),repliesRemaining:n,
 customerModeActive:false,canExitCustomerMode:false
},vault:{
 beansRepliesRemaining:n,beansTopUpRepliesRemaining:n+2,studiosCreditsRemaining:n+3,tools:[]
},transactions:[],nextCursor:null});

async function setup(page){
 await page.addInitScript(()=>{
  const original=window.fetch.bind(window);
  window.__BANK_REQUESTS=[];
  window.__BANK_REPLY=(idx,json,status=200)=>{
   const item=window.__BANK_REQUESTS[idx];
   if(!item||item.replied)throw new Error("No pending Bank request "+idx);
   item.replied=true;
   item.resolve(new Response(JSON.stringify(json),{status,headers:{"Content-Type":"application/json"}}));
  };
  window.fetch=(url,opts={})=>{
   const target=String(url);
   if(target.includes("/functions/v1/nbl-billing-link"))
    return Promise.resolve(new Response(JSON.stringify({ok:true,state:"not_enrolled"}),{headers:{"Content-Type":"application/json"}}));
   if(target.includes("/functions/v1/nbl-bag")){
    const view=new URL(target).searchParams.get("view");
    if(view!=="bank_status")
      return Promise.resolve(new Response(JSON.stringify({ok:false,code:"FORBIDDEN"}),{status:403,headers:{"Content-Type":"application/json"}}));
    return new Promise(resolve=>window.__BANK_REQUESTS.push({
     url:target,authorization:opts.headers?.Authorization,replied:false,resolve
    }));
   }
   return original(url,opts);
  };
 });
 await page.route("https://clerk.newbeansland.org/npm/**",route=>route.fulfill({
  status:200,contentType:"application/javascript",
  headers:{"Access-Control-Allow-Origin":"*"},body:fakeClerk
 }));
 await page.goto("/vault.html");
 await expect(page).toHaveURL(/\/customer-bank\.html#vault-view$/);
}

const switchTo=(page,id)=>page.evaluate(id=>window.__BANK_CLERK.setIdentity(id),id);
const waitRequest=(page,count)=>page.waitForFunction(n=>window.__BANK_REQUESTS.length>=n,count);
const reply=(page,idx,data,status)=>page.evaluate(({idx,data,status})=>window.__BANK_REPLY(idx,data,status),{idx,data,status});

test("Bank ignores a late previous-user response after account switch",async({page})=>{
 await setup(page);
 await switchTo(page,"user_A");await waitRequest(page,1);
 await switchTo(page,"user_B");await waitRequest(page,2);
 const requests=await page.evaluate(()=>window.__BANK_REQUESTS.map(r=>({url:r.url,auth:r.authorization})));
 expect(requests[0].auth).toBe("Bearer fixture-token-user_A");
 expect(requests[1].auth).toBe("Bearer fixture-token-user_B");
 await reply(page,1,own(37));
 await expect(page.locator("#membership-replies")).toHaveText("37");
 await reply(page,0,own(99));
 await expect(page.locator("#membership-replies")).toHaveText("37");
 await expect(page.locator("#vault-balances")).toContainText("Studios credits: 40");
});

test("sign-out clears Bank records even with a request pending",async({page})=>{
 await setup(page);
 await switchTo(page,"user_A");await waitRequest(page,1);
 await reply(page,0,own(6));
 await expect(page.locator("#membership-replies")).toHaveText("6");
 await page.locator("#bank-refresh").click();await waitRequest(page,2);
 await switchTo(page,null);
 await expect(page.locator("#available")).toHaveText("");
 await expect(page.locator("#membership-replies")).toHaveText("—");
 await reply(page,1,own(500));
 await expect(page.locator("#available")).toHaveText("");
});
