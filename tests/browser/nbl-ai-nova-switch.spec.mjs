import {test,expect} from "@playwright/test";
import {createHash} from "node:crypto";

test("NBL AI website switches directly to scoped Nova text; no Pulse runtime or provider calls",async({page,baseURL})=>{
 const calls=[],notice="Synthetic adult consent notice",digest=createHash("sha256").update(notice).digest("hex");
 await page.addInitScript(()=>{
  let userId="user_nblaiadulta";const listeners=[];
  window.Clerk={load:async()=>{},addListener:fn=>{listeners.push(fn);return ()=>{};},
   get isSignedIn(){return Boolean(userId);},get user(){return userId?{id:userId,primaryEmailAddress:{emailAddress:"test@example.test"}}:null;},
   get session(){return userId?{id:"sess_"+userId,getToken:async()=>"fixture."+userId}:null;}
  };
  window.__switchAiAccount=id=>{userId=id;listeners.forEach(fn=>fn());};
 });
 await page.route("**/*",route=>new URL(route.request().url()).origin===new URL(baseURL).origin?route.continue():route.abort());
 await page.route("https://tvypdakofcrlvnwporhh.supabase.co/**",async route=>{
  const request=route.request(),p=new URL(request.url()).pathname;
  const headers={"Access-Control-Allow-Origin":"*","Access-Control-Allow-Headers":"authorization,content-type,accept","Access-Control-Allow-Methods":"GET,POST,OPTIONS"};
  if(request.method()==="OPTIONS")return route.fulfill({status:204,headers});
  const body=request.postDataJSON();calls.push({p,body,authorization:request.headers().authorization});
  let payload={messages:[],conversations:[],meter:{},providers:[],knowledge:{}};
  if(p.endsWith("/nbl-core/account/summary"))payload={...payload,assistantCapabilities:{beans:{provider:"OpenAI",eligible:true},nova:{provider:"Meta",mode:"restricted-adult-text",eligible:true,providerDispatch:true}},novaEnrollment:{status:"consented",consentActive:true,notice:{version:"nova-adult-standard-text-v1",text:notice,digest}}};
  if(p.endsWith("/nbl-core/chat")&&body?.persona==="nova")payload={identity:"nova",speaker:"Nova",modelUsed:true,model:"muse-ember-1.1",source:"supabase-nbl-foundation-runtime",requestId:body.requestId,conversationId:"12345678-1234-4abc-8abc-123456789abc",message:"Scoped fictional reply",sources:[],actions:[]};
  if(p.endsWith("/nbl-core/chat")&&body?.sharedEquipment?.action==="status")payload={identity:"nbl_equipment",available:true,notice:"nbl-shared-openai-equipment-v1",disclosure:"Shared NBL equipment uses OpenAI, not Nova’s Meta model. Only the prompt and files you choose (or your own saved knowledge when selected) are processed. Provider retention may apply. Existing NBL membership and usage limits apply. Do not provide credentials or private child information. No chat history, posting or social permissions are included.",tools:["web","file","transcribe"]};
  if(p.endsWith("/nbl-core/chat")&&body?.sharedEquipment?.action==="run")payload={identity:"nbl_equipment",provider:"openai",tool:body.sharedEquipment.tool,requestId:body.sharedEquipment.requestId,ephemeral:true,modelUsed:true,message:"Synthetic shared tool result",sources:[{title:"Example",url:"https://example.com/"}]};
  return route.fulfill({status:200,contentType:"application/json",headers,body:JSON.stringify(payload)});
 });
 await page.goto("/",{waitUntil:"domcontentloaded"});
 await page.getByRole("button",{name:"Open Beans",exact:true}).click();
 const novaSwitch=page.getByRole("button",{name:"Switch to Nova",exact:true});
 await expect(novaSwitch).toBeVisible();
 await novaSwitch.click();
 const nova=page.getByRole("dialog",{name:"Nova",exact:true});
 await expect(nova).toBeVisible();await expect(page.locator("#nbl-beans-input")).toBeHidden();
 await expect(nova.getByRole("button",{name:"Send to Nova"})).toBeEnabled();
 await nova.getByRole("button",{name:"PDF reader (on device)"}).click();
 const reader=page.getByRole("dialog",{name:"NBL PDF Reader",exact:true});
 await expect(reader).toBeVisible();await expect(reader.getByRole("button",{name:"Attach PDF to Beans"})).toBeHidden();
 await expect(reader.getByText("Choose a PDF. Local reading is free. No AI attachment.")).toBeVisible();
 await reader.getByRole("button",{name:"✕ Close"}).click();await expect(reader).toBeHidden();
 await expect(nova.getByRole("link",{name:"Still visual editor"})).toHaveAttribute("href","/still.html");
 const box=await nova.boundingBox();expect(box.x).toBeGreaterThanOrEqual(0);expect(box.x+box.width).toBeLessThanOrEqual(page.viewportSize().width+1);
 expect((await nova.getByRole("button",{name:"Send to Nova"}).boundingBox()).height).toBeGreaterThanOrEqual(44);
 await nova.locator("#nblAiNovaText").fill("Synthetic question");
 await nova.getByRole("button",{name:"Send to Nova"}).click();
 await expect(nova.getByText("Nova: Scoped fictional reply")).toBeVisible();
 const actual=calls.filter(c=>c.p.endsWith("/nbl-core/chat")&&c.body?.persona==="nova");
 expect(actual).toHaveLength(1);expect(actual[0].authorization).toBe("Bearer fixture.user_nblaiadulta");
 expect(actual[0].body.messages).toEqual([{role:"user",content:"Synthetic question"}]);
 expect(calls.some(c=>/\/pulse\/|\/messenger\/|checkout|generate|publish/.test(c.p))).toBe(false);
 await nova.getByRole("button",{name:"Shared AI tools"}).click();
 await expect(nova.getByLabel("Shared AI tool")).toBeVisible();
 await nova.getByLabel("Shared AI tool").selectOption("web");
 await nova.getByLabel("Prompt for NBL equipment").fill("Only this synthetic tool prompt");
 await nova.getByRole("button",{name:"Run selected NBL tool"}).click();
 await expect(nova.getByText("Synthetic shared tool result")).toBeVisible();
 const equipment=calls.filter(c=>c.body?.sharedEquipment?.action==="run");
 expect(equipment).toHaveLength(1);
 expect(equipment[0].body).toEqual({persona:"nova",sharedEquipment:{action:"run",notice:"nbl-shared-openai-equipment-v1",tool:"web",requestId:expect.any(String),prompt:"Only this synthetic tool prompt",attachments:[]}});
 expect(equipment[0].authorization).toBe("Bearer fixture.user_nblaiadulta");
 await expect(nova.getByText("Nova: Scoped fictional reply")).toBeVisible();
 await nova.getByLabel("Shared AI tool").selectOption("transcribe");
 await nova.getByLabel("Files for selected equipment").setInputFiles({name:"synthetic.wav",mimeType:"audio/wav",buffer:Buffer.from("synthetic fixture")});
 await nova.getByRole("button",{name:"Run selected NBL tool"}).click();
 await expect(nova.getByText("Synthetic shared tool result")).toBeVisible();
 const transcription=calls.filter(c=>c.body?.sharedEquipment?.tool==="transcribe");
 expect(transcription).toHaveLength(1);
 expect(transcription[0].body.sharedEquipment.attachments).toEqual([{name:"synthetic.wav",mime:"audio/wav",data:Buffer.from("synthetic fixture").toString("base64")}]);
 await page.evaluate(()=>window.__switchAiAccount("user_nblaiadultb"));
 await expect(nova.getByText("Synthetic shared tool result")).toHaveCount(0);
 await expect(nova.getByText("Nova: Scoped fictional reply")).toHaveCount(0);
 await nova.getByRole("button",{name:"Switch to Beans",exact:true}).click();
 await expect(page.locator("#nbl-beans-input")).toBeVisible();await expect(nova).toBeHidden();
});
