import "./check-foundation-ebook-separation.test.mjs";
import "./check-nbl-connect-account.test.mjs";
import fs from "node:fs";
import path from "node:path";
import vm from "node:vm";
import {fileURLToPath} from "node:url";

const root=new URL("..",import.meta.url);
const rootPath=fileURLToPath(root);
const read=relative=>fs.readFileSync(new URL(relative,root),"utf8");
const header=read("nbl-world-header.js");
const plans=read("nbl-product-plans.js");
const support=read("nbl-chat-support.html");
const profile=read("company-profile.html");
const legal=read("nbl-chat-legal.html");
const terms=read("terms.html");
const privacy=read("privacy.html");
const deletion=read("account-deletion.html");
const university=read("university.html");
const universityArrival=read("university.html");
const account=read("account.html");
const bank=read("customer-bank.html");
const universityCheckout=read("university-storefront.js");
const portal=read("nbl-portal.js");
const home=read("index.html");
const books=read("books.html");
const lulu=read("lulu/index.html");
let failed=false;

function requireText(source,text,message){
  if(!source.includes(text)){
    console.error("[website-repair] FAIL:",message);
    failed=true;
  }
}

function forbidText(source,text,message){
  if(source.includes(text)){
    console.error("[website-repair] FAIL:",message);
    failed=true;
  }
}

const block=(start,end)=>header.slice(header.indexOf(start),header.indexOf(end,header.indexOf(start)));
const historyLoad=block("const loadSignedInBeansHistory=async()=>{","const replaceBeansConversation=");
const newConversation=block("const startNewBeansConversation=()=>{","const loadDrawerConversation=");
const oldConversation=block("const loadDrawerConversation=async(id)=>{","const renderChatDrawerHistory=");
const signOut=block('chatDrawerAccountAction.addEventListener("click",async()=>{',"for(const button of modeButtons)");
const accountListener=block("clerk.addListener(()=>{","});\n  }).catch");
const popstate=block('window.addEventListener("popstate",()=>{','document.addEventListener("keydown",event=>{');
const plusLock=block("const showPlusLocked=","const showPlusReady=");
const drawerOpen=block("const setChatDrawerOpen=open=>{","const appendPlusMessage=");
const beansChat=block('beansForm.addEventListener("submit",async event=>{','plusForm.addEventListener("submit",async event=>{');
const plusChat=block('plusForm.addEventListener("submit",async event=>{','plusCourse.addEventListener("change",()=>{');

requireText(historyLoad,"beansHistoryRequestGeneration","Latest history load has no request-generation guard.");
requireText(historyLoad,"beansAccountGeneration","Latest history load has no account-generation guard.");
requireText(historyLoad,"beansConversationGeneration","Latest history load has no conversation-generation guard.");
requireText(historyLoad,"currentClerkUserId()!==identity.userId","Latest history may render for a different signed-in user.");
requireText(newConversation,"invalidateBeansHistoryLoad();","New Chat does not invalidate latest history.");
requireText(newConversation,"beansConversationGeneration++;","New Chat does not advance the conversation generation.");
requireText(oldConversation,"invalidateBeansHistoryLoad();","Opening an old conversation does not invalidate latest history.");
requireText(oldConversation,"currentClerkUserId()!==identity.userId","Old conversation load does not verify the active account.");
requireText(signOut,"clearBeansTranscript(","Sign-out does not clear the in-memory Beans transcript.");
requireText(signOut,"showPlusLocked(","Sign-out does not clear/hide the Professor Grey transcript.");
requireText(accountListener,"beansAccountGeneration++;","Clerk account changes do not advance the account generation.");
requireText(accountListener,"invalidateBeansHistoryLoad();","Clerk account changes do not invalidate outstanding history loads.");
requireText(accountListener,"if(!accountChanged)","Same-user Clerk/session updates should not reload the latest conversation.");
requireText(accountListener,"clearBeansTranscript(","Account switch/sign-out does not clear the visible Beans transcript.");
requireText(plusLock,"clearPlusTranscript();","Loss of Professor Grey access leaves its in-memory transcript intact.");
requireText(plusChat,"accessRequestGeneration!==plusAccessRequestGeneration","Professor Grey responses are not guarded against account/access changes.");
requireText(plusChat,"currentClerkUserId()!==identity.userId","Professor Grey response does not verify the active account.");
requireText(beansChat,"accountGeneration!==beansAccountGeneration","Beans responses are not guarded against account changes.");
requireText(beansChat,"conversationGeneration!==beansConversationGeneration","Beans responses are not guarded against New Chat or conversation switches.");
requireText(beansChat,"currentClerkUserId()!==requestedUserId","Beans responses do not verify the active signed-in account.");
requireText(header,"let activeBeansChatController=null;","Website Chat has no cancellable active request state.");
requireText(newConversation,"cancelActiveBeansChat();","New Chat does not cancel the previous Beans request.");
requireText(oldConversation,"cancelActiveBeansChat();","Opening saved history does not cancel the previous Beans request.");
requireText(signOut,"cancelActiveBeansChat();","Sign-out leaves the previous Beans request running.");
requireText(accountListener,"cancelActiveBeansChat();","Account switching leaves the previous Beans request running.");
requireText(beansChat,'if(!text||beansSubmit.disabled) return;',"Website Chat can double-submit while a send is already starting.");
requireText(beansChat,"signal:controller.signal","Website Chat requests are not cancellable.");
requireText(beansChat,"cache:\"no-store\"","Website Chat requests are missing explicit no-store behavior.");
requireText(beansChat,'userMessageEl.dataset.nblFailedSend="true"',"Failed sends must be visibly marked as failures.");
requireText(beansChat,"beansHistory.pop();","Failed sends leave the unsent user turn in conversation context.");
requireText(beansChat,'retry.textContent="Edit / retry"',"Failed sends must offer deliberate retry.");
requireText(header,'data-nbl-beans-stop',"Website Chat is missing a visible Stop control.");
requireText(header,'cancelActiveBeansChat({announce:true})',"Website Stop control is not wired to cancel the active request.");
requireText(header,'renderBeansContent',"Website Chat is missing safe rich reply rendering.");
requireText(header,'Copy Beans reply',"Website Chat is missing per-reply copy.");
requireText(header,'Read Beans reply aloud',"Website Chat is missing per-reply read aloud.");
requireText(header,'event.key!=="Enter"||event.shiftKey||event.isComposing',"Website composer is missing Enter-to-send / Shift+Enter newline behavior.");
requireText(header,"beansForm.requestSubmit(beansSubmit);","Enter-to-send is not routed through the real Chat form.");

requireText(header,'["search","Search","#nbl-search",false]',"Search navigation still targets a missing page.");
requireText(header,'data-nbl-open-search',"Search links do not open the existing modal.");
const findHtml=(directory)=>{
  return fs.readdirSync(directory,{withFileTypes:true}).flatMap(entry=>{
    const entryPath=path.join(directory,entry.name);
    if(entry.isDirectory()) return entry.name===".git"?[]:findHtml(entryPath);
    return entry.isFile()&&entry.name.endsWith(".html")?[entryPath]:[];
  });
};
for(const filename of findHtml(rootPath)){
  const html=fs.readFileSync(filename,"utf8");
  const headerScript=html.indexOf("nbl-world-header.js");
  if(headerScript>=0){
    const catalogScript=html.indexOf("nbl-product-plans.js");
    // The University is explicitly CLOSED for tuition. Its free email-notice
    // page uses the shared header but intentionally has no paid-plan catalog.
    // Do not weaken this requirement for any other website route.
    const isClosedUniversityNotice=false; // New Founder order: no .org university information pages.
    if(catalogScript<0||catalogScript>headerScript){
      console.error("[website-repair] FAIL: shared header loads without its earlier canonical catalog in",path.relative(rootPath,filename));
      failed=true;
    }
  }
  if(/<a\b[^>]*\bhref\s*=\s*["'][^"']*(?:^|\/)search\.html(?:[?#][^"']*)?["']/i.test(html)){
    console.error("[website-repair] FAIL: visible Search link points to /search.html in",path.relative(rootPath,filename));
    failed=true;
  }
}

requireText(header,'aria-label="Open Beans"',"The AI launcher must be named Beans.");
requireText(header,'<img src="/Beans_Hi_Basic.png" alt="" aria-hidden="true">',"Homepage Chat launcher is not using the new official Standard Beans artwork.");
forbidText(header,'data:image/webp;base64,',"Inline Base64 Chat artwork returned; use the stable repository asset.");
requireText(header,'<h2 id="nbl-beans-title">Beans</h2>',"The AI dialog title must be Beans.");
requireText(header,'data-nbl-chat-mode="beans" role="tab"',"Beans is not named as the regular Chat tab.");
requireText(header,'data-nbl-chat-mode="plus" role="tab" aria-controls="nbl-chat-panel-plus" aria-selected="false" aria-label="NBL Unreasonable Doubts Professor Grey™ / Virgo System™" tabindex="-1" hidden',"Preserved Professor Grey tab is not hidden from public Chat.");
forbidText(header,'class="nbl-chat-drawer-item nbl-beans-grey-link"',"Grey's school must not appear in the Beans assistant menu.");
forbidText(header,'class="nbl-chat-drawer-item nbl-beans-people-link"',"Messenger must not appear in the Beans assistant menu.");
forbidText(header,'Beans is the New Beansland AI assistant. NBL Chat is where people message people',"Removed promotional copy has returned.");
for(const stale of ["Talk to Beans","Beans is free to use. No account required.","beta test NBL Chat","request beta access"]){
  forbidText(header,stale,`Stale Chat naming/status wording remains: ${stale}`);
}
requireText(header,"Free Beans requires a free NBL account.","Sign-in requirement for free Beans is missing.");
requireText(header,'data-nbl-beans-signin',"Beans sign-in link is missing.");
requireText(header,'data-nbl-beans-signup',"Beans free-account sign-up link is missing.");
requireText(header,"future Beans features and upcoming testing opportunities","Homepage still describes Chat as unreleased.");

requireText(header,'chatDrawer.querySelector("[data-nbl-chat-drawer-close]")?.focus()',"Opening the drawer does not move focus inside it.");
requireText(header,'if(opening)setBeansToolMenu(false);',"Opening the Chat drawer does not close the Beans tool menu.");
requireText(drawerOpen,'chatDrawer.inert=false',"The drawer is not available to keyboard focus when opened.");
requireText(drawerOpen,'chatDrawer.inert=true',"The drawer is not removed from focus when closed.");
requireText(header,'if(event.shiftKey&&(document.activeElement===first||!chatDrawer.contains(document.activeElement)))',"Drawer focus is not trapped on Shift+Tab.");
requireText(header,'else if(!event.shiftKey&&(document.activeElement===last||!chatDrawer.contains(document.activeElement)))',"Drawer focus is not trapped on Tab.");
requireText(header,'chatDrawerOpener?.isConnected?chatDrawerOpener:chatDrawerToggle',"Drawer close does not restore focus to its opener.");
requireText(header,'event.key!=="Escape"',"Escape handling for overlays is missing.");
requireText(header,'aria-controls="nbl-chat-panel-beans"',"Beans tab does not control its tabpanel.");
requireText(header,'aria-controls="nbl-chat-panel-plus"',"Preserved University tabpanel relationship is missing.");
requireText(header,'data-nbl-tools-toggle',"Beans + tools control is missing.");
forbidText(header,'data-nbl-drawer-tools',"The drawer must not duplicate the Beans composer tools control.");
requireText(header,'data-nbl-tools-toggle aria-expanded="false" aria-controls="nbl-beans-tools-menu"',"Beans composer tools must start collapsed and control their menu.");
requireText(header,'event.key==="ArrowRight"',"Arrow-key tab navigation is missing.");
requireText(header,'if(event.target===beansPanel) closeBeans();',"Outer Chat backdrop does not close the dialog.");
requireText(popstate,"setChatDrawerOpen(false);","Back does not close the drawer first.");
requireText(popstate,"window.history.pushState","Back does not preserve the open Chat state after dismissing the drawer.");
requireText(header,"window.history.pushState({...window.history.state,nblChatOverlay:chatHistoryEntry}","Opening Chat does not create a UI history state.");
requireText(header,"const shouldConsumeHistory=!fromPopState","Closing Chat does not distinguish UI-close from browser Back.");
requireText(header,"if(shouldConsumeHistory) window.history.back();","Closing Chat leaves a duplicate same-page history entry behind.");

requireText(home,"Free Campus Tours Open","Homepage must show the approved free University tour.");
requireText(home,"Authorized learner access is separate.","Homepage must preserve separate learner authorization.");
requireText(home,"Enter the Hall","Homepage must route visitors into the public school campus.");
requireText(university,"Public campus and free Homeroom are open. Authorized learner access is separate.","University must distinguish public campus from authorized learner access.");
requireText(books,"https://books.newbeansland.org/","Connected NBL Books Payhip custom domain is missing from the bookstore.");
requireText(books,"Digital · Payhip","Books no longer states the digital Payhip route.");
requireText(books,"Physical · Lulu","Books no longer states the physical Lulu route.");
requireText(books,"https://books.newbeansland.org/b/jIEUZ","Doctor/Rocketship Standard Edition Payhip link is missing.");
requireText(books,"https://books.newbeansland.org/order?link=HUf3o&amp;pricing_plan=yZGjlqkvzN","Active Payhip Founders Bundle checkout is missing.");
requireText(books,"https://www.lulu.com/shop/jamel-hawkins/the-doctorrocketship-test/paperback/product-v82z82q.html","Standard Edition softcover Lulu link is missing.");
requireText(books,"https://www.lulu.com/shop/jamel-hawkins/the-doctorrocketship-test/hardcover/product-454pmjj.html","Standard Edition hardcover Lulu link is missing.");
requireText(books,"https://www.lulu.com/shop/jamel-hawkins/the-doctorrocketship-test/hardcover/product-454pvdd.html","Standard Edition deluxe Lulu link is missing.");
requireText(books,"https://www.lulu.com/shop/jamel-hawkins/the-doctorrocketship-test/paperback/product-nvn4p7p.html","Islamic Dilemma softcover Lulu link is missing.");
requireText(books,"https://www.lulu.com/shop/jamel-hawkins/the-doctorrocketship-test/hardcover/product-m2e82gq.html","Islamic Dilemma hardcover Lulu link is missing.");
requireText(books,"https://www.lulu.com/shop/jamel-hawkins/the-doctorrocketship-test/hardcover/product-q6qv49m.html","Islamic Dilemma deluxe Lulu link is missing.");
requireText(books,"https://svc.lulu.com/?items=dc35ccd4-bdc1-497d-ba69-fa4316fc16a6","Tree That Grew Lulu purchase button is missing.");
requireText(books,"Physical · Lulu link pending verification","People Zoo physical ACORN is not being held pending a verified Lulu URL.");
requireText(books,"Digital · Payhip link pending verification","People Zoo digital ACORN is not being held pending a verified Payhip URL.");
forbidText(books,"https://buy.stripe.com/","Books returned to duplicate Stripe checkout instead of Payhip/Lulu routing.");
forbidText(books,"https://cash.app/","Books returned to the manual Cash App backup.");
forbidText(books,'id="direct-order"',"Manual book-order form returned.");
forbidText(books,'payhip-embed-page',"Oversized Payhip product embed returned to Books.");
forbidText(books,"https://payhip.com/embed-page.js","Payhip embed loader returned to Books.");
forbidText(books,"<lulu-buy-button","Embedded Lulu widget returned to Books.");
forbidText(lulu,"<lulu-buy-button","Embedded Lulu widget returned to the Lulu shelf.");
forbidText(books,"https://js.lulu.com/lulu-buy.js","Lulu widget loader returned to Books.");
forbidText(lulu,"https://js.lulu.com/lulu-buy.js","Lulu widget loader returned to the Lulu shelf.");
forbidText(portal,"activateLuluDirectBuy","Dynamic duplicate Books purchase banner returned.");
forbidText(books,"new-beansland.myshopify.com/collections/nbl-books","Books returned to Shopify checkout/catalog routing.");
forbidText(books,"amazon.com/People-Zoo-Jamel-Hawkins-ebook","People Zoo digital checkout drifted away from Payhip.");
forbidText(books,'<div class="store-cover">', "Oversized duplicate decorative book-cover panels returned to Books.");


for(const value of ['$4.99 / 7 days','$24.99/month','$40/month','$100/month','$9.99/month','$9.99 one-time','+500 successful replies','$29.99 one-time','$34.99 one-time','$54.99 one-time','$184.99 one-time','$449.99 one-time','$14.99/month']){
  requireText(plans,value,`Canonical locked plan value is missing: ${value}`);
}
const planFields=["beans.price","nblPlus.price","nblUsage.price","fullNbluDiy.price","beans.replies","beans.renewal","beansUniversity.price","foundationStudentContinuation.price","foundationUniversity.price","getMore.price","getMore.replies","foundationProgram.price","foundationProgram.renewal","guidedFoundation.price","fullNblu.price","nbluContinuation.price"].map(dataNblPlanValue=>({dataset:{nblPlanValue:dataNblPlanValue},textContent:""}));
const planContext={window:{},document:{querySelectorAll:()=>planFields}};
vm.runInNewContext(plans,planContext);
for(const field of planFields){
  const expected=field.dataset.nblPlanValue.split(".").reduce((value,key)=>value?.[key],planContext.window.NBL_PRODUCT_PLANS);
  if(field.textContent!==expected){
    console.error("[website-repair] FAIL: canonical plan field was not hydrated:",field.dataset.nblPlanValue);
    failed=true;
  }
}
requireText(header,"NBL_PRODUCT_PLANS.getMore.expiry","Drawer does not use the canonical non-expiring reply-balance wording.");
requireText(header,"NBL_PRODUCT_PLANS.foundationProgram.price","Public search does not use the canonical Foundation Program price.");
requireText(terms,"receive one seven-day free Beans trial","Terms must describe the approved free trial.");
requireText(terms,"NBL Basic costs $24.99/month","Terms must describe NBL Basic.");
requireText(terms,"NBL Plus costs $40/month","Terms must describe NBL Plus.");
requireText(terms,"Deluxe costs $100/month","Terms must describe Founder’s Deluxe.");
requireText(terms,"Public Homeroom remains free","Terms must preserve free public Homeroom.");
requireText(terms,"Eligible verified adult school purchases use the separate approved tuition and enrollment process through newbeansland.org, not the school campus","Terms must keep school purchases verified and separate from the free campus.");
requireText(terms,"Other learning offers and protected classrooms remain subject to current verified eligibility and availability","Terms must preserve remaining protected classroom and offer gates.");
requireText(terms,"The independent learning site is hosted at nblschool.com","Terms must keep school academics on the independent domain.");
// Founder 2026-11-13: .org redirects to the independent school, with no duplicate University page.
requireText(universityArrival,"url=https://nblschool.com/","University .org landing must redirect to official school.");
requireText(university,'href="https://nblschool.com/"',"Independent University domain link missing.");
forbidText(university,'data-nbl-university-interest-form',"University must not publish a secondary registration form.");
for(const blocked of ['nblu-pay','nblu-one-entry','/billing/checkout','university-storefront.js','December 1']){
 forbidText(university,blocked,"Closed University must not advertise checkout or class date: "+blocked);
}
forbidText(university,'data-study-lab',"No University classroom belongs on .org.");
forbidText(university,'university-campus.html',"No alternate local campus navigation is allowed.");
forbidText(university,"https://buy.stripe.com/","Public New Beansland University page contains a raw Stripe checkout.");
requireText(header,"window.NBLBillingBridge","Shared authenticated billing bridge is missing.");
requireText(header,"meter:requestNblMeter","Shared membership meter bridge is missing.");
requireText(account,'id="membershipCard"',"Account membership handoff is missing.");
requireText(account,'href="/customer-bank.html#membership-card"',"Account must hand membership to NBL Bank.");
requireText(bank,'data-bank-billing-plan="nbl_basic"',"Bank Basic checkout control is missing.");
forbidText(account,'data-account-billing-plan="foundation_student_continuation"',"Account must not show University continuation checkout.");
requireText(bank,'data-bank-billing-plan="topup_500"',"Bank Get More checkout control is missing.");
requireText(bank,"id=\"vault-view\"","Bank usage view is missing.");
for(const staleUniversityAccountCopy of [
  "Optional connected account",
  "using the normal checkout do not require an account",
  "Account connection is optional.",
  "Checkout and enrollment stay separate from this account-status check."
]){
  forbidText(header,staleUniversityAccountCopy,"University account panel still describes enrollment identity as optional.");
}
forbidText(header,'data-nbl-billing-plan="beans"',"Legacy Starter checkout returned to the public header.");
for(const plan of ['beans_university','foundation_student_continuation','foundation_university','full_foundation','full_nblu_diy','full_nblu','nblu_continuation']) forbidText(header,`data-nbl-billing-plan="${plan}"`,"School payment control must not exist in Beans: "+plan);
requireText(header,'href="/pricing.html#university"',"School pricing link must remain readable.");
requireText(header,'button.disabled=initialDisabled.get(button)??true',"Billing failure must not enable held University checkouts.");
requireText(header,'href="/customer-bank.html#membership-card">Choose in the Account Center</a>',"Membership checkout must route to NBL Bank.");
forbidText(header,'data-nbl-billing-plan="topup_500"',"Get More checkout bypasses NBL Bank.");
requireText(header,'/billing/checkout',"Chat checkout is not routed through the server gateway.");
requireText(header,'Manage billing in the Account Center',"Billing management must route through NBL Bank.");
requireText(support,"free Beans trial lasts seven days or 20 successful replies","Support must show the approved trial.");
forbidText(support,'href="/university.html#enroll"',"Support must not suggest paid University enrollment is open.");
requireText(support,'href="https://nblschool.com/"',"Support must link directly to independent NBL University school.");
forbidText(support,"and Full Foundation at","Chat support still markets the retired Full Foundation name.");
requireText(support,"checkout and billing management are available in the NBL Account Center","Support does not document verified signed-in Beans checkout.");
requireText(terms,"Stripe processes card payments through NBL","Terms must explain Stripe card processing.");
requireText(privacy,"signed-in website checkout is handed off to Stripe","Privacy does not document Stripe checkout handling.");
requireText(deletion,"Deleting NBL application data does not cancel an active Stripe subscription","Account deletion does not explain active subscription cancellation.");
for(const staleBillingCopy of ["website checkout/payment rails for the Chat plans are not currently available","website checkout/payment rails for these plans are not currently available","The public Chat-plan catalog is not a website checkout"]){
  forbidText(support,staleBillingCopy,"Support still says checkout is unavailable.");
  forbidText(terms,staleBillingCopy,"Terms still say checkout is unavailable.");
  forbidText(privacy,staleBillingCopy,"Privacy still says checkout is unavailable.");
  forbidText(deletion,staleBillingCopy,"Account deletion still says checkout is unavailable.");
}
requireText(terms,"seven-day free Beans trial","Terms omit the current free trial.");
requireText(privacy,'data-nbl-plan-value="getMore.replies"',"Privacy does not use canonical reply allowances.");
requireText(deletion,'data-nbl-plan-value="getMore.price"',"Account deletion information omits the canonical Get More catalog.");
requireText(privacy,"Sign-in and password/security controls are handled by Clerk.","Privacy does not preserve Clerk-owned security.");
requireText(deletion,"Clerk's secure account controls","Account deletion does not retain Clerk-owned security.");
for(const [page,source] of [["Support",support],["Legal",legal],["Account Deletion",deletion]]){
  requireText(source,'nbl-world-header.css',"Shared website shell CSS is missing from "+page+".");
  requireText(source,'nbl-world-header.js',"Shared website shell JavaScript is missing from "+page+".");
}
for(const obsolete of ["Google Play","Android app","return to the Android","Google Play Billing"]){
  forbidText(support,obsolete,"Support has obsolete platform-first instructions.");
  forbidText(terms,obsolete,"Terms have obsolete platform-first payment wording.");
  forbidText(privacy,obsolete,"Privacy has obsolete platform-first payment wording.");
  forbidText(deletion,obsolete,"Account deletion has obsolete platform-first payment wording.");
}

for(const forbidden of ["STRIPE_SECRET_KEY","SUPABASE_SERVICE_ROLE_KEY","OPENAI_API_KEY","sk-proj-","NBL_GUIDED_ACCESS_SYNC_SECRET","NBL_UNIVERSITY_PROGRESS_SYNC_SECRET"]){
  forbidText(header,forbidden,`Public header contains a private secret marker: ${forbidden}`);
  forbidText(plans,forbidden,`Public catalog contains a private secret marker: ${forbidden}`);
}

// Public-facing brands: Beans is AI; NBL Messenger is human messaging.
// Keep historic support URLs and the historical NBL Chat™ mark for continuity,
// but never advertise NBL Chat as a current third service.
for(const [label,source] of [
  ["Support",support],["Terms",terms],["Privacy",privacy],
  ["Account deletion",deletion],["Header",header],
  ["Pricing",read("pricing.html")],["Public AI index",read("llms.txt")]
])forbidText(source,"NBL Chat",label+" still markets the retired NBL Chat service.");
for(const path of ["chat.html","member-chat.html"]){
  const page=read(path);
  requireText(page,"<h1>Pulse Connect</h1>",path+" must show current human-messaging brand.");
  requireText(page,'rel="canonical" href="https://newbeansland.org/messenger/"',
    path+" must point at the sole official Messenger canonical.");
  forbidText(page,"NBL Chat",path+" must not display retired NBL Chat branding.");
}
requireText(support,"Beans & NBL Messenger Support","Support must name both current services.");
requireText(profile,"Beans and NBL Messenger; NBL Digital Services","Company profile description must use NBL Messenger instead of retired NBL Chat.");
forbidText(profile,"Beans and NBL Chat","Company profile still describes retired product.");
requireText(legal,"historical NBL Chat™ name","Historical mark must remain identified as historical.");
requireText(header,"Beans · What’s next","Homepage newsletter still advertises the old product.");

// Worker permission gates: website Copilot workers must not be auto-selected.
const webInspector=read(".github/agents/the-health-inspector.agent.md");
const webFixer=read(".github/agents/the-fixer.agent.md");
requireText(webInspector,"disable-model-invocation: true","Website Inspector could start an unapproved paid agent.");
requireText(webInspector,'tools: ["read", "search", "github/*", "playwright/*", "cloudflare-docs/*"]',"Website Inspector gained editing or production MCP tools.");
requireText(webFixer,"disable-model-invocation: true","Website Fixer could start an unapproved paid agent.");
requireText(webFixer,'tools: ["read", "search", "edit", "execute", "github/*", "playwright/*", "cloudflare-docs/*"]',"Website Fixer agent toolbox does not match approved local repair permissions.");
requireText(webFixer,"Do not run paid cloud agent tasks without explicit Founder approval","Website Fixer does not preserve cost approval.");
forbidText(webInspector,'cloudflare/*',"Website Inspector must never have broad Cloudflare account tools.");

// Founder-approved NBL company identity is one unchanged uploaded gold mark.
// Department art, Beans character art, Founder seals and protected academic art
// remain separate; do not replace them with a generic company favicon.
const officialNblMark="/assets/brand/nbl-official-mark.png";
for(const path of [
  "index.html","nbl-world-header.js","nbl-portal.js","nbl-commercial.js",
  "pulse/index.html","messenger/index.html","site.webmanifest",
  "lulu/index.html","studio/index.html","clothing.html",
  "people-zoo.html","purchase-requested.html","404.html","about.html"
]){
  const source=read(path);
  requireText(source,officialNblMark,path+" must use the one Founder-uploaded NBL official mark.");
  for(const oldMark of ["NBL-Brand.png","NBL-New-Official-Seal.png"]){
    if(path==="nbl-portal.js") continue; // historical filename keys intentionally redirect to the new mark.
    forbidText(source,oldMark,path+" still renders an older company logo.");
  }
}
requireText(read("assets/README.md"),"nbl-official-mark.png","Brand library must document canonical mark.");

if(failed) process.exitCode=1;
else console.log("[website-repair] PASS: NBL school tours use independent domain, no .org University cashier or fake campus; protected identity and billing holds remain intact.");
