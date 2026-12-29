import { readFileSync } from "node:fs";
import { test, expect } from "@playwright/test";

for (const stage of ["home", "connect", "my-pulse"]) {
  test(stage + " retains the account boundary on a guest visit", async ({ page }) => {
    const calls = [];
    await page.addInitScript(() => {
      window.Clerk = { isSignedIn: false, session: null, load: async () => {}, addListener() {} };
    });
    await page.route("https://esm.sh/@stream-io/feeds-client@**", route =>
      route.fulfill({contentType:"application/javascript",body:"export class FeedsClient {}"}));
    await page.route("**/functions/v1/**", route => {
      calls.push(route.request().url());
      return route.abort();
    });
    await page.goto("/pulse/" + stage + "/");
    await expect(page.locator("#signIn")).toBeVisible();
    if (stage === "home") await expect(page.locator("#socialStatus")).toContainText("Sign in");
    else if (stage === "connect") await expect(page.locator("#socialStatus")).toBeHidden();
    else {
      await expect(page.locator("[data-platform]")).toHaveCount(19);
      await expect(page.locator("[data-recheck]").first()).toBeHidden();
    }
    expect(calls).toEqual([]);
  });
}

test("member pages automatically load the feed, private overview and connection states", async ({ page }) => {
  const requests = [];
  await page.addInitScript(() => {
    window.Clerk = {
      isSignedIn: true, user: {id:"fixture"}, session: {getToken: async () => "fixture"},
      load: async () => {}, addListener() {}
    };
  });
  await page.route("https://esm.sh/@stream-io/feeds-client@**", route => route.fulfill({
    contentType:"application/javascript",
    body:"export class FeedsClient {async connectUser(){} feed(){return {getOrCreate:async()=>({activities:[]})}}}"
  }));
  await page.route("**/functions/v1/**", route => {
    const action = route.request().postDataJSON()?.action;
    const url = route.request().url();
    requests.push({action,url});
    if (url.includes("nbl-meta-business"))
      return route.fulfill({status:503,json:{ok:false,reason:"unavailable"}});
    return route.fulfill({json:{
      ok:true, me:{role:"member",handle:"fixture"}, user:{id:"fixture"}, key:"fixture",token:"fixture",
      threads:[],conversations:[],connections:[],users:[],nextOffset:null
    }});
  });
  await page.goto("/pulse/home/");
  await expect(page.locator("#socialStatus")).toHaveText("For You ready.");
  await page.locator("#pulseComposerTriggerBtn").click();
  await expect(page.locator("#pulseComposerSheet")).toBeVisible();
  await page.locator("#pulseComposerClose").click();
  const shortcut=page.locator('.shortcuts a[href="/studios.html"]');
  await expect(shortcut).toHaveCount(1);
  await expect(page.locator('.shortcuts a[href="/studio/"]')).toHaveCount(0);
  if(await shortcut.isVisible()) await shortcut.click();
  else {
    await page.getByRole("button",{name:"Your profile and menu"}).click();
    await page.locator("#pulseMenuView").getByRole("link",{name:"Studios",exact:true}).click();
  }
  await expect(page).toHaveURL(/\/studios\.html$/);
  await expect(page.getByRole("link",{name:/Still · Image/})).toHaveAttribute("href","/still.html");
  await page.getByRole("link",{name:/Image maker/}).click();
  await expect(page).toHaveURL(/\/still\.html#image-production-title$/);
  await expect(page.locator("#image-production-title")).toBeVisible();
  requests.length = 0;
  await page.goto("/pulse/connect/");
  await expect.poll(() => requests.some(row => row.action === "list_threads")).toBe(true);
  // Signed-in Connect checks Instagram eligibility once (read-only
  // /inbox/access, reviewer-connect); no inbox read, DM, or publish call
  // may fire on load. The fixture omits `eligible`, so the IG panel stays off.
  const igCalls = requests.filter(row => row.url.includes("nbl-instagram-connect"));
  expect(igCalls).toHaveLength(1);
  expect(igCalls[0].url).toContain("/nbl-instagram-connect/inbox/access");
  expect(igCalls[0].action).toBe("access");
  await page.locator('[data-pulse-inbox="facebook"]').click();
  await expect(page.locator("#pulseInboxProviderNote")).toContainText("unavailable");
  await page.goto("/pulse/my-pulse/");
  await expect(page.locator("[data-platform=pulse]").first()).toHaveText("Connected");
  await expect(page.locator("[data-platform=facebook]").first()).toHaveText("Unknown — check again");
  const before = requests.filter(row => row.url.includes("nbl-meta-business")).length;
  await page.locator("[data-recheck]:visible").first().click();
  await expect.poll(() => requests.filter(row => row.url.includes("nbl-meta-business")).length).toBeGreaterThan(before);
});

test("Inspector: actual member avatar decodes in Connect and My Pulse, broken photo falls back", async ({page}) => {
  const own="https://fixture.stream-io-cdn.com/own.png";
  const peer="https://fixture.stream-io-cdn.com/peer.png";
  const png=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAIAAACQd1PeAAAADElEQVR4nGOQzt0GAAHlAT+AOzIUAAAAAElFTkSuQmCC","base64");
  let broken=false;
  await page.addInitScript(() => {
    window.Clerk={isSignedIn:true,user:{id:"user_fixture"},session:{getToken:async()=>"fixture"},load:async()=>{},addListener(){}};
  });
  await page.route("https://fixture.stream-io-cdn.com/**", route =>
    broken && route.request().url()===own ? route.fulfill({status:404}) :
      route.fulfill({contentType:"image/png",body:png}));
  await page.route("**/functions/v1/**", route => {
    const action=route.request().postDataJSON()?.action;
    const thread={id:"11111111-1111-4111-8111-111111111111",thread_type:"direct",peer:{userId:"user_peer",handle:"peer",avatarUrl:peer}};
    return route.fulfill({json:{ok:true,me:{role:"member",handle:"fixture",avatarUrl:own},threads:action==="list_threads"?[thread]:[],messages:[],connections:[]}});
  });
  const decoded=async (locator, expectedUrl)=>{
    await expect(locator).toHaveAttribute("src",expectedUrl);
    await expect.poll(()=>locator.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
  };
  await page.goto("/pulse/connect/");
  await decoded(page.locator(".pulse-unified-thread img").first(), peer);
  await page.goto("/pulse/my-pulse/");
  await decoded(page.locator(".avatar-btn img"), own);
  const profileButton=page.locator(".rail-btn[data-nav=profile]:visible,.avatar-btn:visible");
  await profileButton.click();
  await expect(page.locator(".big-avatar")).toBeVisible();
  await decoded(page.locator(".big-avatar img"), own);
  broken=true;
  await page.reload();
  await expect(page.locator(".avatar-btn")).toHaveText("F");
  await expect(page.locator(".avatar-btn img")).toHaveCount(0);
  await profileButton.click();
  await expect(page.locator(".big-avatar")).toBeVisible();
  await expect(page.locator(".big-avatar")).toHaveText("F");
});

test("Inspector: a cached status module without the avatar export keeps both member screens working", async ({page,baseURL}) => {
  test.skip(!["127.0.0.1","localhost"].includes(new URL(baseURL).hostname), "Test identity stays local.");
  const marker = "\n// Member avatars use only URLs from the existing NBL Social avatar contract.";
  const source = readFileSync(new URL("../../pulse/my-pulse-status.mjs", import.meta.url), "utf8");
  const boundary = source.indexOf(marker);
  expect(boundary).toBeGreaterThan(0);
  let servedOldStatus = 0;
  await page.route("**/pulse/my-pulse-status.mjs", route => {
    servedOldStatus++;
    return route.fulfill({contentType:"application/javascript",body:source.slice(0,boundary)});
  });
  await page.addInitScript(() => {
    window.Clerk={isSignedIn:true,user:{id:"user_fixture"},session:{getToken:async()=>"fixture"},load:async()=>{},addListener(){}};
  });
  const avatarRequests = [];
  await page.route("https://fixture.stream-io-cdn.com/**", route => {
    avatarRequests.push(route.request().url());
    return route.abort();
  });
  await page.route("**/functions/v1/**", route => {
    const action = route.request().postDataJSON()?.action;
    const thread={id:"11111111-1111-4111-8111-111111111111",thread_type:"direct",peer:{userId:"user_peer",handle:"peer",avatarUrl:"https://fixture.stream-io-cdn.com/peer.png"}};
    return route.fulfill({json:{ok:true,me:{role:"member",handle:"fixture",avatarUrl:"https://fixture.stream-io-cdn.com/own.png"},threads:action==="list_threads"?[thread]:[],messages:[],connections:[]}});
  });
  await page.goto("/pulse/connect/");
  const thread = page.locator(".pulse-unified-thread").first();
  await expect(thread).toBeVisible();
  await expect(thread.locator(".pulse-net-avatar")).toHaveText("P");
  await thread.click();
  await expect(page.locator("#pulseMemberReplyForm")).toBeVisible();
  await page.goto("/pulse/my-pulse/");
  await expect(page.locator("[data-platform=pulse]").first()).toHaveText("Connected");
  await page.locator(".rail-btn[data-nav=profile]:visible,.avatar-btn:visible").click();
  await expect(page.locator(".big-avatar")).toBeVisible();
  await expect(page.locator(".big-avatar")).toHaveText("F");
  expect(servedOldStatus).toBeGreaterThanOrEqual(2);
  expect(avatarRequests).toEqual([]);
});
