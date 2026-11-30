import {test,expect} from "@playwright/test";

test("Pulse Connect mobile: one finger scrolls inbox and conversation without zoom",async({page,browserName,isMobile})=>{
 test.skip(browserName!=="chromium"||!isMobile,"Native touch emulation only");
 // Real page markup and CSS; synthetic layout rows only. No account, provider or message requests.
 await page.route("**/*",route=>route.request().resourceType()==="script"?route.abort():route.continue());
 const cdp=await page.context().newCDPSession(page);
 async function swipe(x,y,distance){
  await cdp.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
  for(let i=1;i<=12;i++){await cdp.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x,y:y-distance*i/12}]});await page.waitForTimeout(16);}
  await cdp.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
 }
 for(const width of [320,393]){
  await page.setViewportSize({width,height:740});
  await page.goto("/messenger/");
  await page.evaluate(()=>{
   document.querySelector("[data-chat-guest]").hidden=true;
   document.querySelector("[data-chat-app]").hidden=false;
   document.querySelector("[data-chat-userbar]").hidden=false;
   document.querySelector("[data-chat-myhandle]").textContent="@fixture_long_mobile_username";
   const list=document.querySelector("[data-chat-threads]");
   for(let i=0;i<24;i++){const b=document.createElement("button");b.className="thread";b.textContent="Synthetic conversation "+i;list.append(b);}
   window.scrollTo(0,0);
  });
  const dims=await page.evaluate(()=>({width:document.documentElement.clientWidth,scrollWidth:document.documentElement.scrollWidth,overflow:getComputedStyle(document.querySelector(".sidebar")).overflowY,scale:visualViewport.scale}));
  expect(dims.scrollWidth).toBeLessThanOrEqual(dims.width+1);expect(dims.overflow).toBe("visible");expect(dims.scale).toBeCloseTo(1,1);
  await swipe(Math.floor(width/2),620,350);
  await expect.poll(()=>page.evaluate(()=>scrollY)).toBeGreaterThan(100);
  expect(await page.locator(".sidebar").evaluate(e=>e.scrollTop)).toBe(0);
  await page.evaluate(()=>{
   document.querySelector("[data-chat-app]").classList.add("chat-open");
   const area=document.querySelector("[data-chat-messages]");
   for(let i=0;i<45;i++){const d=document.createElement("div");d.className="message";d.textContent="Synthetic message "+i;area.append(d);}
   window.scrollTo(0,0);area.scrollTop=0;
  });
  await expect(page.locator(".conversation")).toBeVisible();
  const box=await page.locator("[data-chat-messages]").boundingBox();expect(box.height).toBeGreaterThan(100);
  expect(await page.locator("[data-chat-messages]").evaluate(e=>getComputedStyle(e).overflowY)).toBe("visible");
  // Allow the previous native fling to settle and start inside the visible messages.
  await page.waitForTimeout(300);
  await page.evaluate(()=>window.scrollTo(0,0));
  const visible=await page.locator("[data-chat-messages]").boundingBox();
  const y=Math.min(visible.y+visible.height-20,520);
  expect(y-visible.y).toBeGreaterThan(100);
  const hit=await page.evaluate(({x,y})=>!!document.elementFromPoint(x,y)?.closest("[data-chat-messages]"),{x:Math.floor(width/2),y});
  expect(hit).toBe(true);
  await swipe(Math.floor(width/2),y,Math.min(220,y-visible.y-15));
  await expect.poll(()=>page.evaluate(()=>scrollY)).toBeGreaterThan(30);
  expect(await page.locator("[data-chat-messages]").evaluate(e=>e.scrollTop)).toBe(0);
  await expect(page.locator("[data-chat-compose]")).toBeVisible();
  expect(await page.evaluate(()=>visualViewport.scale)).toBeCloseTo(1,1);
 }
 await cdp.detach();
});
