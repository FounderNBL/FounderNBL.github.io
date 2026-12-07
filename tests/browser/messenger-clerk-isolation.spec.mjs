import { test, expect } from "@playwright/test";
import { execFileSync } from "node:child_process";

// Synthetic Clerk identities, no actual customer credentials or private data.
const identityFixture = (initialUser = null) => String.raw`
(() => {
  const listeners=[];
  let current=${JSON.stringify(initialUser)};
  const session={getToken:async()=>"fake-fixture-token"};
  window.Clerk={
    load:async()=>{},
    addListener:callback=>{listeners.push(callback);return()=>{};},
    get isSignedIn(){return Boolean(current);},
    get session(){return current?session:null;},
    get user(){return current?{id:current}:null;},
    signOut:async()=>{current=null;listeners.forEach(f=>f({session:null,user:null}));}
  };
  window.__NBL_TEST_SET_IDENTITY=id=>{
    current=id;
    listeners.forEach(f=>f({session:id?session:null,user:id?{id}:null}));
  };
})();
`;
test.beforeEach(async({page}, testInfo)=>{
  const initialUser = testInfo.annotations.some(item => item.type === "signed-in-member") ? "user_A" : null;
  await page.addInitScript({content:identityFixture(initialUser)});
  await page.route("**/social-realtime.js*",route=>route.fulfill({
    status:200,contentType:"application/javascript",
    body:"window.NBLSocialRealtime={watchInbox(){return ()=>{}},watchThread(){return ()=>{}}};"
  }));
});

test("Messenger independently restores Clerk session and clears private UI on logout",async({page})=>{
  await page.route("**/functions/v1/nbl-social",route=>{
    const {action}=route.request().postDataJSON();
    const payload=action==="me"?{ok:true,me:{handle:"alice"}}:
      action==="list_threads"?{ok:true,threads:[{id:"private-a",title:"PRIVATE_A_THREAD",thread_type:"direct",peer:{handle:"PRIVATE_A_THREAD"}}]}:
      {ok:true,messages:[]};
    return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(payload)});
  });
  await page.goto("/messenger/");
  await expect(page.locator("[data-chat-app]")).toBeHidden();
  await page.evaluate(()=>window.__NBL_TEST_SET_IDENTITY("user_A"));
  await expect(page.locator("[data-chat-myhandle]")).toHaveText("@alice");
  await expect(page.locator("[data-chat-threads]")).toContainText("PRIVATE_A_THREAD");
  await page.evaluate(()=>window.__NBL_TEST_SET_IDENTITY(null));
  await expect(page.locator("[data-chat-app]")).toBeHidden();
  await expect(page.locator("[data-chat-guest]")).toBeVisible();
  await expect(page.locator("[data-chat-threads]")).toBeEmpty();
  await expect(page.locator("[data-chat-messages]")).not.toContainText("PRIVATE_A_THREAD");
  await expect(page.locator("[data-chat-myhandle]")).toHaveText("@NBL member");
});

test("Messenger ignores delayed account A responses after account B signs in",async({page})=>{
  let requestsA=0,completedA=0;
  let releaseA;
  const waitA=new Promise(resolve=>{releaseA=resolve;});
  let current="A";
  await page.route("**/functions/v1/nbl-social",async route=>{
    const {action}=route.request().postDataJSON();
    const isA=current==="A";
    if(isA){requestsA++;await waitA;}
    const prefix=isA?"ACCOUNT_A_PRIVATE":"account-b";
    const payload=action==="me"?{ok:true,me:{handle:prefix}}:
      action==="list_threads"?{ok:true,threads:[{id:isA?"thread-A":"thread-B",title:isA?"ACCOUNT_A_PRIVATE_THREAD":"B visible conversation",thread_type:"direct",peer:{handle:isA?"ACCOUNT_A_PRIVATE_THREAD":"B visible conversation"}}]}:
      {ok:true,messages:[]};
    await route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(payload)});
    if(isA)completedA++;
  });
  await page.goto("/messenger/");
  await page.evaluate(()=>window.__NBL_TEST_SET_IDENTITY("user_A"));
  await expect.poll(()=>requestsA).toBe(2);
  current="B";
  await page.evaluate(()=>window.__NBL_TEST_SET_IDENTITY("user_B"));
  await expect(page.locator("[data-chat-myhandle]")).toHaveText("@account-b");
  await expect(page.locator("[data-chat-threads]")).toContainText("B visible conversation");
  releaseA();
  await expect.poll(()=>completedA).toBe(2);
  await expect(page.locator("[data-chat-myhandle]")).toHaveText("@account-b");
  await expect(page.locator("[data-chat-threads]")).not.toContainText("ACCOUNT_A_PRIVATE");
  await expect(page.locator("[data-chat-messages]")).not.toContainText("ACCOUNT_A_PRIVATE");
});

test("Messenger shows a rejected video call beside the conversation, not just in the footer",async({page})=>{
  const threadId="11111111-1111-4111-8111-111111111111";
  await page.route("**/functions/v1/nbl-social",route=>{
    const {action}=route.request().postDataJSON();
    const payload=action==="me"?{ok:true,me:{handle:"NBLFounderOfficial",role:"founder"}}:
      action==="list_threads"?{ok:true,threads:[{id:threadId,thread_type:"direct",peer:{handle:"friend"}}]}:
      {ok:true,messages:[]};
    return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(payload)});
  });
  let videoRequests=0;
  await page.route("**/functions/v1/nbl-video",route=>{
    videoRequests++;
    return route.fulfill({status:503,contentType:"application/json",body:JSON.stringify({
      ok:false,reason:"video_unavailable",message:"NBL calling is unavailable. No call was placed."
    })});
  });
  await page.goto("/messenger/");
  await page.evaluate(()=>window.__NBL_TEST_SET_IDENTITY("user_founder"));
  await expect(page.locator("[data-chat-threads] .thread")).toHaveCount(1);
  await page.locator("[data-chat-threads] .thread").click();
  const video=page.locator("[data-chat-video-call]");
  await expect(video).toBeEnabled();
  await page.locator(".thread-menu summary").click();
  await video.click();
  await expect(page.locator("[data-chat-video-feedback]")).toBeVisible();
  await expect(page.locator("[data-chat-video-feedback]")).toContainText("NBL calling is unavailable");
  expect(videoRequests).toBe(1);
  await expect(page.locator("[data-chat-messages]")).not.toContainText("NBL video call invitation:");
});

test("Pulse links into the same signed-in Messenger without automatically sending a DM",async({page})=>{
  let directRequests=0;
  await page.route("**/functions/v1/nbl-social",route=>{
    const action=route.request().postDataJSON()?.action;
    if(action==="direct")directRequests++;
    const result=action==="me"?{ok:true,me:{handle:"alice",role:"member"}}:
      action==="list_threads"?{ok:true,threads:[]}:{ok:true,messages:[]};
    return route.fulfill({status:200,contentType:"application/json",body:JSON.stringify(result)});
  });
  await page.goto("/messenger/?dm=friend_123");
  await page.evaluate(()=>window.__NBL_TEST_SET_IDENTITY("user_A"));
  await expect(page.locator("[data-chat-dm-handle]")).toHaveValue("@friend_123");
  await expect(page.locator("[data-chat-status]")).toContainText("Press Open");
  expect(directRequests).toBe(0);
  await expect(page.locator("a[href='/pulse/']")).toHaveCount(1);
});

test("Pulse DM deep links stay on Pulse, while the full Messenger app remains optional",async({page})=>{
 await page.goto("/pulse/?messages=1&dm=friend_123");
 await expect(page).toHaveURL(/\/pulse\/\?messages=1&dm=friend_123/);
 await expect(page.locator("#pulseMemberInbox")).toHaveCount(1);
 await expect(page.locator("#pulseMemberInboxNav")).toHaveCount(1);
 await expect(page.locator("#pulseMemberReplyForm")).toHaveCount(1);
 await expect(page.locator("#pulseInstagramInbox")).toHaveCount(1);
 await expect(page.locator("iframe#pulseMessengerFrame")).toHaveCount(0);
});

test("Pulse has a separate Messenger link without an embedded call or chat frame",{annotation:{type:"signed-in-member"}},async({page})=>{
  await page.route("https://esm.sh/@stream-io/feeds-client@**", route => route.fulfill({
    contentType:"application/javascript",
    body:"export class FeedsClient { async connectUser(){} feed(){return {getOrCreate:async()=>({activities:[]})}} }"
  }));
  await page.route("**/functions/v1/**", route => route.fulfill({json:{
    ok:true, me:{role:"member",handle:"fixture"}, user:{id:"user_A"}, key:"fixture",
    token:"fixture", users:[], threads:[], messages:[], connections:[]
  }}));
  await page.goto("/pulse/");
  await expect(page).toHaveURL(/\/pulse\/home\/$/);
  await expect(page.locator("iframe#pulseMessengerFrame")).toHaveCount(0);
  await expect(page.locator("[data-feed='messages']")).toHaveCount(0);
  await page.getByRole("button",{name:"Your profile and menu"}).click();
  const link=page.locator("#pulseMenuView").getByRole("link",{name:"Pulse Connect calls",exact:true});
  await expect(link).toBeVisible();
  await expect(link).toHaveAttribute("href","/messenger/");
  await link.click();
  await expect(page).toHaveURL(/\/messenger\/$/);
  await expect(page.locator("iframe#pulseMessengerFrame")).toHaveCount(0);
});

test("Playwright repair equipment rejects missing, altered and duplicated knowledge entries",()=>{
  const output=execFileSync(process.execPath,["scripts/nbl-playwright-repair.mjs","self-test"],{encoding:"utf8",timeout:10000});
  expect(output).toContain("16 offline assertions passed");
});


test("Repair equipment reproduces real baseline failure and repairs only an isolated checkout",({},testInfo)=>{
  test.skip(testInfo.project.name!=="chromium","The independent proof already exercises both browser projects");
  test.skip(!process.env.NBL_MASTER_CODE_BOOK_PATH,"The optional repair proof requires the authorized local Book");
  testInfo.setTimeout(180000);
  const output=execFileSync(process.execPath,["scripts/nbl-playwright-repair-proof.mjs"],{encoding:"utf8",timeout:165000});
  console.log("NBL_REPAIR_PROOF "+output.trim());
  expect(JSON.parse(output.trim()).originalUnchanged).toBe(true);
});
