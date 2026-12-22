import { test, expect } from "@playwright/test";

test("Beans welcome appears briefly then clears space for chat", async ({page}) => {
  await page.goto("/", {waitUntil:"domcontentloaded"});
  await page.getByRole("button", {name:"Open Beans"}).click();
  const stage=page.locator("#nbl-chat-panel-beans [data-nbl-beans-presence]");
  const artwork=stage.locator("img.nbl-beans-presence-art");
  await expect(stage).toBeVisible();
  await expect(artwork).toHaveAttribute("src","/Beans_Hi_Basic.png");
  await expect.poll(async()=>artwork.evaluate(img=>img.complete && img.naturalWidth>0)).toBe(true);
  // Wait for the approved hybrid stylesheet before checking the default.
  await expect.poll(()=>page.locator('link[data-nbl-beans-hybrid]').evaluate(el=>Boolean(el.sheet))).toBe(true);
  // A greeting photo is opt-in; the separate wardrobe test verifies that it remains independent.
  await expect(stage).toHaveCSS("background-image","none");
  await expect(stage).toHaveCSS("background-color","rgba(0, 0, 0, 0)");
  const log=page.locator("#nbl-chat-panel-beans [data-nbl-beans-log]");
  await log.evaluate(el=>{
    for(let i=0;i<30;i++){
      const div=document.createElement("div");
      div.className="nbl-beans-message is-beans";
      div.textContent="Test conversation message "+i;
      el.append(div);
    }
    el.scrollTop=el.scrollHeight;
  });
  await expect(stage).toBeHidden();
  await expect(page.locator("#nbl-beans-input")).toBeVisible();
  await expect(page.locator("#nbl-chat-panel-beans [data-nbl-beans-log]")).toBeVisible();
});

test("Five free Beans looks and a user background remain independent", async ({page}) => {
  await page.goto("/", {waitUntil:"domcontentloaded"});
  await page.getByRole("button", {name:"Open Beans"}).click();
  const image=page.locator("#nbl-chat-panel-beans .nbl-beans-presence-art");
  const stage=page.locator("#nbl-chat-panel-beans [data-nbl-beans-presence]");
  await page.locator("[data-nbl-customize-open]").click();
  const names=["standard","crossed","jersey","cargoWave","cargoPoint"];
  for(const name of names) await expect(page.locator(`[data-nbl-look="${name}"]`)).toBeEnabled();
  await expect(page.locator("[data-nbl-premium-outfits]")).toBeDisabled();
  await page.locator('[data-nbl-look="cargoWave"]').click();
  await expect(image).toHaveAttribute("src","/Beans_Hi_Cargo.png");
  await page.locator('[data-nbl-customize-tab="appearance"]').click();
  // A local image can change independently; do not upload it to Beans or replace the character.
  const tinyPng=Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAQAAAC1HAwCAAAAC0lEQVR42mP8/x8AAwMCAO+tm1sAAAAASUVORK5CYII=","base64");
  await page.locator('[data-nbl-customize-photo="greeting"]').setInputFiles({name:"personal.png",mimeType:"image/png",buffer:tinyPng});
  await expect(image).toHaveAttribute("src","/Beans_Hi_Cargo.png");
  const customBackground=await stage.evaluate(el=>getComputedStyle(el).backgroundImage);
  expect(customBackground).toContain("blob:");
  await page.locator('[data-nbl-customize-tab="wardrobe"]').click();
  await page.locator('[data-nbl-look="jersey"]').click();
  await expect(image).toHaveAttribute("src","/Beans_Hi_Soccer.png");
  const keptBackground=await stage.evaluate(el=>getComputedStyle(el).backgroundImage);
  expect(keptBackground).toBe(customBackground);
  await page.locator('[data-nbl-look="standard"]').click();
  await expect(image).toHaveAttribute("src","/Beans_Hi_Basic.png");
  expect(await stage.evaluate(el=>getComputedStyle(el).backgroundImage)).toBe(customBackground);
});

test("Beans composer keeps the message field widest and exposes real microphone and intelligence controls", async ({page})=>{
  await page.goto("/",{waitUntil:"domcontentloaded"});
  await page.getByRole("button",{name:"Open Beans"}).click();
  const field=page.locator("#nbl-beans-input");
  const mic=page.locator("[data-nbl-beans-mic]");
  const intelligence=page.locator("[data-nbl-intelligence-toggle]");
  await expect(mic.locator("svg")).toBeVisible();
  await expect(intelligence).toBeVisible();
  const textWidth=await field.evaluate(el=>el.getBoundingClientRect().width);
  const micWidth=await mic.evaluate(el=>el.getBoundingClientRect().width);
  expect(textWidth).toBeGreaterThan(micWidth*3);
  await intelligence.click();
  await expect(page.locator("[data-nbl-intelligence-menu]")).toBeVisible();
  await page.locator('[data-nbl-intelligence-level="medium"]').click();
  await expect(intelligence).toHaveAttribute("aria-label","Beans intelligence: Medium");
  await field.fill("Test the welcome dismissal");
  await expect(page.locator("[data-nbl-beans-presence]")).toBeHidden();
});

test("Beans handles a direct navigation request locally without AI calls or location access",async({page})=>{
 let aiCalls=0;await page.route("**/functions/v1/nbl-foundation-runtime**",r=>{if(r.request().method()==="POST")aiCalls++;return r.abort();});
 await page.goto("/",{waitUntil:"domcontentloaded"});await page.getByRole("button",{name:"Open Beans"}).click();
 const input=page.locator("#nbl-beans-input");await input.fill("Beans, take me to Central Park");await input.press("Enter");
 const nav=page.locator("[data-nbl-navigation-card]");await expect(nav).toBeVisible();
 await expect(nav.locator("[data-nav-destination]")).toHaveValue("Central Park");
 await expect(nav.getByRole("link",{name:"Open navigation"})).toHaveAttribute("href",/destination=Central\+Park/);
 await expect(nav.locator("iframe")).toHaveCount(0);expect(aiCalls).toBe(0);
 await nav.getByRole("button",{name:"Close navigation"}).click();await expect(nav).toHaveCount(0);
 await input.fill("Take me home");await input.press("Enter");await expect(page.locator("[data-nav-destination]")).toHaveValue("");
});


test("All five outfits change the visible chat avatar after the welcome collapses",async({page})=>{
 await page.goto("/",{waitUntil:"domcontentloaded"});
 await page.getByRole("button",{name:"Open Beans"}).click();
 await page.locator("#nbl-beans-input").fill("Wardrobe test");
 await expect(page.locator("[data-nbl-beans-presence]")).toBeHidden();
 await page.locator("[data-nbl-customize-open]").click();
 const avatar=page.locator("#nbl-beans-panel .nbl-beans-avatar");
 for(const [name,file] of Object.entries({crossed:"Beans_Crossarmed.png",jersey:"Beans_Hi_Soccer.png",cargoWave:"Beans_Hi_Cargo.png",cargoPoint:"Beans_Peace_Sign.png",standard:"Beans_Hi_Basic.png"})){
  const button=page.locator(`[data-nbl-look="${name}"]`);
  await button.click();
  await expect(button).toHaveAttribute("aria-pressed","true");
  await expect(avatar).toBeVisible();
  await expect(avatar).toHaveAttribute("src","/"+file);
  await expect.poll(()=>avatar.evaluate(img=>img.complete&&img.naturalWidth>0)).toBe(true);
 }
 await page.locator("[data-nbl-customize-close]").click();
 await expect(avatar).toBeVisible();
});


test("Only the top-left changing portrait opens customization, on desktop and mobile",async({page})=>{
 for(const viewport of [{width:1280,height:800},{width:390,height:844}]){
  await page.setViewportSize(viewport);
  await page.goto("/",{waitUntil:"domcontentloaded"});
  await page.getByRole("button",{name:"Open Beans"}).click();
  const head=page.locator("#nbl-beans-panel .nbl-beans-head");
  const trigger=head.getByRole("button",{name:"Customize Beans",exact:true});
  await expect(trigger).toHaveCount(1);
  await expect(trigger.locator("img.nbl-beans-avatar")).toBeVisible();
  await expect(trigger).toHaveText("");
  await expect(head.locator(".nbl-beans-title-wrap [data-nbl-customize-open]")).toHaveCount(1);
  await expect(trigger).toHaveAttribute("aria-expanded","false");
  await trigger.focus();await page.keyboard.press("Enter");
  const sheet=page.locator(".nbl-beans-customize-sheet");
  await expect(sheet).toBeVisible();
  await sheet.locator('[data-nbl-look="crossed"]').click();
  await expect(trigger.locator("img")).toHaveAttribute("src","/Beans_Crossarmed.png");
  await sheet.getByRole("button",{name:"Close customization"}).click();
  await expect(sheet).toBeHidden();await expect(trigger).toBeFocused();
  await trigger.click();await expect(sheet).toBeVisible();
  await page.keyboard.press("Escape");await expect(sheet).toBeHidden();
 }
});
