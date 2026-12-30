import {test,expect} from "@playwright/test";
import {readFileSync} from "node:fs";

test.beforeEach(async({page})=>{
  // Exercise the REAL page, IndexedDB, import/export buttons and NBL Reader.
  // Mock ONLY paid/external engine scripts so CI needs no CDN or provider key.
  await page.addInitScript(()=>{
    class FakePdf {
      constructor(){this.count=1;}
      setProperties(){}setFont(){}setFontSize(){}text(){}
      addImage(data,format,x,y,w,h){window.__nblCoverExportReceipt={format,x,y,w,h,jpeg:data.startsWith('data:image/jpeg;')};}
      splitTextToSize(text){return String(text).match(/.{1,65}/g)||[""];}
      addPage(){this.count++;}
      output(format){if(format!=="blob")throw Error("not blob");
        return new Blob(["%PDF-1.7\n", "X".repeat(1400)],{type:"application/pdf"});}
    }
    window.jspdf={jsPDF:FakePdf};
    window.pdfjsLib={
      GlobalWorkerOptions:{},
      getDocument:()=>({promise:Promise.resolve({
        numPages:2,
        getPage:async number=>({
          getTextContent:async()=>({items:[{str:"Real text from page "+number+" that a user can edit."}]}),
          getViewport:({scale})=>({width:432*scale,height:648*scale}),
          render:()=>({promise:Promise.resolve()})
        }),
        destroy:async()=>{}
      })})
    };
  });
  for(const src of [
    "**/ajax/libs/pdf.js/3.11.174/pdf.min.js",
    "**/ajax/libs/jspdf/2.5.2/jspdf.umd.min.js",
    "**/ajax/libs/pdf.js/3.11.174/pdf.worker.min.js",
    "**/npm/jszip@3.10.1/**",
    "**/npm/epubjs@0.3.93/**"
  ])await page.route(src,route=>route.fulfill({status:200,contentType:"application/javascript",body:"/* external engine mocked in this isolated test */"}));
});
test("NBL Books draft is given to NBL Reader and can be opened on the same device",async({page})=>{
  await page.goto("/book-creator.html");
  await expect(page.getByRole("heading",{name:"Create Your Own Book"})).toBeVisible();
  await page.locator("#title").fill("My Reader Test");
  await page.locator("#author").fill("NBL Guest");
  await page.locator("#manuscript").fill("This is a complete local draft produced for the book reader handoff test.");
  await page.locator("#make-pdf").click();
  await expect(page.locator("#creator-status")).toContainText("Your PDF is ready");
  await page.locator("#give-to-reader").click();
  await expect(page.locator("#creator-status")).toContainText("Saved");
  // The PDF is already saved in the device's Reader library. A challenged
  // cross-page navigation is unverified browser evidence, not a missing book
  // or a broken counter. Keep genuine HTTP errors and count mismatches failing.
  const [readerResponse]=await Promise.all([
    page.waitForNavigation({waitUntil:"domcontentloaded"}),
    page.getByRole("link",{name:"Open my library"}).click()
  ]);
  expect(readerResponse,"NBL Reader did not return a navigation response.").not.toBeNull();
  const headers=readerResponse.headers();
  const status=readerResponse.status();
  if(status===403&&String(headers["cf-mitigated"]||"").toLowerCase()==="challenge"){
    console.log("NBL_EXTERNAL_UNVERIFIED creator-to-reader http=403 cf-mitigated=challenge cf-ray="+
      String(headers["cf-ray"]||"unknown"));
    test.skip(true,"UNVERIFIED: Cloudflare challenged Book Creator to Reader navigation; a real device check is needed.");
  }
  expect(status,"Unexpected HTTP "+status+" when opening NBL Reader from Book Creator").toBeLessThan(400);
  await expect(page.locator("#library-count")).toHaveText("1 book");
  await expect(page.getByRole("heading",{name:"My-Reader-Test-reading-draft.pdf"})).toBeVisible();
  await page.getByRole("button",{name:"Read"}).click();
  await expect(page.locator("#page-label")).toHaveText("Page 1 of 2");
  await page.locator("#next-page").click();
  await expect(page.locator("#page-label")).toHaveText("Page 2 of 2");
  await page.locator("#save-position").click();
  await expect(page.locator("#reader-status")).toContainText("Bookmark saved");
});
test("PDF giver causes a device download, not a Lulu print order",async({page})=>{
  await page.goto("/book-creator.html");
  await page.locator("#title").fill("My Copy");
  await page.locator("#author").fill("Book Writer");
  await page.locator("#manuscript").fill("The user can download this reading draft freely without any order or bill.");
  await page.locator("#make-pdf").click();
  const wait=page.waitForEvent("download");
  await page.locator("#download-pdf").click();
  const download=await wait;
  assertPath(download.suggestedFilename());
  const path=await download.path();
  const bytes=readFileSync(path);
  expect(bytes.subarray(0,5).toString("utf8")).toBe("%PDF-");
  await expect(page.locator("#creator-status")).toContainText("Download requested");
  await expect(page.getByText("custom print orders held")).toBeVisible();
});
function assertPath(name){if(name!=="My-Copy-reading-draft.pdf")throw Error("Incorrect delivered PDF filename: "+name);}
test("customer PDF can be read into editable manuscript without network upload",async({page})=>{
  await page.goto("/book-creator.html");
  const buffer=Buffer.from("%PDF-1.7\n"+"I".repeat(900));
  await page.locator("#import-file").setInputFiles({name:"My Source.pdf",mimeType:"application/pdf",buffer});
  await expect(page.locator("#creator-status")).toContainText("Extracted text from 2 PDF pages");
  await expect(page.locator("#manuscript")).toHaveValue(/Real text from page 2/);
  await expect(page.locator("#title")).toHaveValue("My Source");
});

test("Still freeform square cover really moves and resizes on desktop or touch, then exports exact template dimensions",async({page},testInfo)=>{
  await page.goto("/book-creator.html");
  await page.locator("#title").fill("Mommy's Strange Tears");
  await page.locator("#author").fill("Jamel Hawkins");
  await page.locator("#print-package").selectOption("square_premium");
  await page.locator("#print-final-pages").fill("36");
  await page.getByText("Exact NBL print cover dimensions",{exact:true}).click();
  await page.locator("#print-template-width").fill("17.391");
  await page.locator("#print-template-height").fill("8.75");
  const preview=page.locator("#print-cover-preview");
  await expect(preview).toBeVisible();
  await expect(page.locator("#print-cover-details")).toContainText("17.391 × 8.750");
  await expect(page.locator("#print-build")).toBeDisabled();
  await preview.scrollIntoViewIfNeeded();
  const b=await preview.boundingBox();
  expect(b).not.toBeNull();
  const x=b.x+b.width*13.016/17.391,y=b.y+b.height*1.45/8.75;
  const dx=b.width*.024,dy=b.height*.047;
  const image=()=>preview.evaluate(el=>el.toDataURL());
  const before=await image();
  if(testInfo.project.use.hasTouch){
    const session=await page.context().newCDPSession(page);
    await session.send("Input.dispatchTouchEvent",{type:"touchStart",touchPoints:[{x,y}]});
    for(let i=1;i<=5;i++)await session.send("Input.dispatchTouchEvent",{type:"touchMove",touchPoints:[{x:x+dx*i/5,y:y+dy*i/5}]});
    await session.send("Input.dispatchTouchEvent",{type:"touchEnd",touchPoints:[]});
    await session.detach();
  }else{
    await page.mouse.move(x,y);await page.mouse.down();await page.mouse.move(x+dx,y+dy,{steps:8});await page.mouse.up();
  }
  expect(await image(),"actual title movement must change rendered canvas").not.toBe(before);
  const selected=await page.locator("#print-selected-layer").inputValue();expect(selected).toBe("title");
  const moved=await image();await preview.focus();await page.keyboard.press("Shift+ArrowDown");
  expect(await image(),"selected box must visibly resize using the keyboard").not.toBe(moved);
  const wait=page.waitForEvent("download");await page.locator("#print-cover-only").click();const download=await wait;
  expect(download.suggestedFilename()).toBe("nbl-cover-candidate.pdf");
  const receipt=await page.evaluate(()=>window.__nblCoverExportReceipt);
  expect(receipt).toEqual({format:"JPEG",x:0,y:0,w:17.391,h:8.75,jpeg:true});
  await expect(page.locator("#print-status")).toContainText("NBL Print has not verified");
  await page.locator("#print-package").selectOption("bw_matte");
  await expect(page.locator("#print-template-width")).toHaveValue("");
  await expect(page.locator("#print-template-height")).toHaveValue("");
  await expect(page.locator("#print-build")).toBeEnabled();
});

test("Still Local Motion records and downloads actual browser video without provider or credit calls",async({page})=>{
  // Only authentication is a fixture; canvas, MediaRecorder, download and playback are real.
  const external=[];
  await page.route("**/*",async route=>{
    const u=new URL(route.request().url());
    if(!["localhost","127.0.0.1"].includes(u.hostname)){external.push(u.origin);return route.abort();}
    if(u.pathname==="/nbl-world-header.js")return route.fulfill({contentType:"application/javascript",body:`
      const c={isSignedIn:false,user:null,session:null,addListener(fn){this.listener=fn}};
      window.NBLAccountBridge={getClerk:async()=>c};
      window.motionSignInTest=()=>{c.isSignedIn=true;c.user={id:"browser-fixture"};c.session={user:c.user};c.listener()};
      window.motionSignOutTest=()=>{c.isSignedIn=false;c.user=null;c.session=null;c.listener()};
    `});
    return route.continue();
  });
  await page.goto("/studio/still-local-motion.html");
  await expect(page.locator("#motionSignIn")).toBeVisible();
  await expect(page.locator("#motionForm")).toBeHidden();
  await page.evaluate(()=>window.motionSignInTest());
  await expect(page.locator("#motionForm")).toBeVisible();
  await page.locator("#motionFormat").selectOption("9:16");
  await page.locator("#motionScenes input[type=number]").fill("2");
  await page.locator("#motionScenes [data-field=title]").fill("Start with a block");
  await page.locator("#motionConsent").check();
  await page.getByRole("button",{name:"Make video",exact:true}).click();
  await expect(page.locator("#motionStatus")).toContainText("Video ready",{timeout:15000});
  const video=page.locator("#motionResult video");
  await expect.poll(()=>video.evaluate(v=>[v.videoWidth,v.videoHeight]),{timeout:10000}).toEqual([540,960]);
  const wait=page.waitForEvent("download");await page.getByRole("link",{name:"Download video"}).click();
  const download=await wait;const bytes=readFileSync(await download.path());
  expect(bytes.length).toBeGreaterThan(1000);
  expect(download.suggestedFilename()).toMatch(/still-motion-\d+\.(webm|mp4)/);
  expect(bytes.subarray(0,4).toString("hex")==="1a45dfa3"||bytes.subarray(4,8).toString()==="ftyp").toBeTruthy();
  await page.getByRole("button",{name:"Save to Still device library"}).click();
  await expect(page.locator("#motionStatus")).toContainText("Saved on this browser");
  await page.evaluate(()=>window.motionSignOutTest());
  await expect(page.locator("#motionResult video")).toHaveCount(0);
  await expect(page.locator("#motionForm")).toBeHidden();
  expect(external).toEqual([]);
});
