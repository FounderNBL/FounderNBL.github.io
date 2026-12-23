import assert from 'node:assert/strict';
import {readFile} from 'node:fs/promises';
// Local fixture: the actual Connect route with intercepted identity and transport.
const {chromium}=await import(process.env.NBL_PLAYWRIGHT_MODULE || 'playwright');
const browser=await chromium.launch({executablePath:process.env.NBL_CHROMIUM_EXECUTABLE || undefined,headless:true});
const threadId="228c2b46-85cd-44c8-a3d7-d6716cba139f";
try{
for(const [width,height] of [[1280,900],[390,844]]){
 const context=await browser.newContext({viewport:{width,height},hasTouch:width===390});
 const page=await context.newPage();page.setDefaultTimeout(6000);
 const errors=[],actions=[];
 page.on("pageerror",e=>errors.push(e.message));
 await page.addInitScript(()=>{window.Clerk={user:{id:"user_synthetic"},session:{getToken:async()=>"fake-clerk-token"},isSignedIn:true,load:async()=>{},addListener(){}};});
 await page.route("**/*",async r=>{
  const u=new URL(r.request().url());
  if(u.hostname==="newbeansland.org"){
   if(u.pathname==="/pulse/home/")return r.fulfill({contentType:"text/html",body:"home destination fixture"});
   if(!u.pathname.startsWith("/pulse/"))return r.fulfill({status:204});
   const name=new URL(".."+u.pathname+(u.pathname.endsWith("/")?"index.html":""),import.meta.url);
   const contentType=u.pathname.endsWith("/")?"text/html":u.pathname.endsWith(".mjs")?"application/javascript":u.pathname.endsWith(".css")?"text/css":"application/octet-stream";
   const body=await readFile(name).catch(()=>null);
   return body?r.fulfill({contentType,body}):r.fulfill({status:404});
  }
  if(u.hostname.endsWith(".supabase.co")){
   const headers={"access-control-allow-origin":"https://newbeansland.org","access-control-allow-headers":"authorization,content-type","access-control-allow-methods":"POST,OPTIONS"};
   if(r.request().method()==="OPTIONS")return r.fulfill({status:204,headers});
   const body=r.request().postDataJSON();actions.push(body);
   const outcomes={
    me:{ok:true,me:{role:"member"}}, list_threads:{ok:true,threads:[{id:threadId,thread_type:"direct",peer:{handle:"partner"},updated_at:"2026-12-07"}]},
    list_messages:{ok:true,messages:[]}
   };
   return r.fulfill({headers,json:outcomes[body.action]||{ok:false,reason:"unknown"}});
  }
  return r.fulfill({status:204});
 });
 await page.goto("https://newbeansland.org/pulse/connect/");
 await page.locator("#pulseInboxList").getByText("@partner").click();
 assert.equal(await page.evaluate(()=>document.documentElement.scrollWidth <= window.innerWidth+1),true,"no horizontal viewport overflow");
 const button=page.getByRole("button",{name:"Conversation details"});
 await button.click();
 await page.getByRole("button",{name:"Close conversation details"}).waitFor();
 await page.keyboard.press("Escape");
 assert.equal(await button.getAttribute("aria-expanded"),"false");
 assert.equal(await page.getByRole("link",{name:"Voice call in Pulse Connect"}).getAttribute("href"),"/messenger/");
 await page.getByRole("button",{name:"Notifications"}).click();
 await page.waitForURL("**/pulse/home/?view=notifications");
 assert.deepEqual([...new Set(actions.map(r=>r.action))].sort(),["list_messages","list_threads","me"]);
 assert.deepEqual(errors,[]);
 console.log("PASS Connect layout",width+"×"+height,"selected thread, details/escape, existing call path and notifications navigation");
 await context.close();
}
}finally{await browser.close();}
