(()=>{
"use strict";
// Catalog was reconciled with the live New Beansland Stripe products/prices on 2026-11-02.
// Clerk provides NBL identity; Stripe owns actual charges. The NBL billing backend
// continues to enforce release holds, ownership rules, and authoritative price IDs.
// Never infer that equal prices mean identical entitlements.
const PLANS=Object.freeze({
  foundation:{title:"Foundation Materials + First Month of Beans",price:"$29.99 once",
    desc:"Two physical books and the first month of regular Beans. No ebooks, digital course materials, coursework, or University enrollment are included.",
    terms:"Beans renews at $24.99/month after the included month with your recurring-payment consent.",plan:null,
    product:"prod_VPTRLvKDm7V5We",priceId:"price_1UOeUBB8jr0ZIsSbopkO6zn6"},
  foundation_university:{title:"Foundation + NBL University — First Month",price:"$34.99 once",
    desc:"Two physical books, included digital materials, the first month of University enrollment with school-only Grey access when approved. New school sales do not include ordinary Beans membership.",
    terms:"Pre-enrollment package. A qualifying Foundation student continuation is a separate $9.99/month product after the first included month.",plan:null,
    product:"prod_VSdkx8i03oTj8v",priceId:"price_1URiSuB8jr0ZIsSbLuuwVa7p"},
  full_foundation:{title:"Guided Foundation — NBL University",price:"$54.99 USD once",
    desc:"Physical and digital Foundation materials, 31 days of eligible guided learning with school-only Grey access. No ordinary Beans membership is included in new school purchases.",
    terms:"One-time USD payment; applicable shipping and taxes are shown at Stripe. No automatic renewal or Beanies. Requires verified adult registration and separate enrollment verification.",plan:"full_foundation",
    product:"prod_VPYLNUOOVaAjCm",priceId:"price_1UOjEVB8jr0ZIsSburX83EuO"},
  full_nblu_diy:{title:"Full NBLU Experience — Digital DIY",price:"$184.99 once",
    desc:"The complete planned full University academic and digital program, without physical books. Self-paced learning and the same 183-day school-only Grey guided-service eligibility as the physical Full NBLU package; no ordinary Beans membership.",
    terms:"Digital delivery only: no books or shipping. Checkout is not connected to the separate Digital DIY entitlement yet. No charge will be started.",plan:null,
    product:"prod_VYZh9w6INqKvIi",priceId:"price_1UXSXxB8jr0ZIsSbIayXWHSL"},
  full_nblu:{title:"Full NBLU Experience",price:"$449.99 once",
    desc:"The physical-books Full University experience, including 183 days of school-only Grey guided access under the prospective offer; no ordinary Beans membership.",
    terms:"Physical-book fulfillment and University instruction follow the package terms; eligible continuation is separate.",plan:null,
    product:"prod_VPTRSoxnHKdmJ3",priceId:"price_1UOeUIB8jr0ZIsSb1acvYFWb"},
  beans_university_monthly:{title:"NBL University + Grey — Monthly",price:"$14.99/month",
    desc:"Prospective school-only Grey and University access without the physical-book package; no ordinary Beans membership.",
    terms:"Monthly renewal; access is subject to University release and student eligibility. Checkout is not wired yet.",plan:null,
    product:"prod_VSdki6fSH4ktB3",priceId:"price_1URiSwB8jr0ZIsSb3uyktHc4"},
  foundation_student_continuation:{title:"Foundation Student Continuation",price:"$9.99/month",
    desc:"Prospective school-only Grey and University continuation specifically for verified $34.99 Foundation + University purchasers after their included first month. Existing contract benefits remain intact.",
    terms:"Eligibility is required. This is not a new-student enrollment option, and checkout is not wired yet.",plan:null,
    product:"prod_VSdk7RRNFclmiu",priceId:"price_1URiSxB8jr0ZIsSbYvs4bnf6"},
  nblu_continuation:{title:"Full NBLU Owner Continuation",price:"$14.99/month",
    desc:"School-only Grey guided University access continuation exclusively for eligible Full NBLU owners after their included period.",
    terms:"Requires verified Full NBLU ownership; monthly renewal until cancelled or changed.",plan:null,
    product:"prod_VPTRbMNgnLeX4Z",priceId:"price_1UOeULB8jr0ZIsSb3Z7wX62y"}
});
const ACCOUNTS="https://accounts.newbeansland.org";
const GATEWAY="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-chat-gateway";
const PUBLISHABLE_KEY="pk_live_Y2xlcmsubmV3YmVhbnNsYW5kLm9yZyQ";
const select=document.getElementById("nblu-program");
const button=document.getElementById("nblu-pay");
const status=document.getElementById("nblu-payment-status");
const consent=document.getElementById("nblu-school-consent");
if(!select||!button||!status||!consent)return;
const price=document.getElementById("nblu-offer-price");
const desc=document.getElementById("nblu-offer-desc");
const terms=document.getElementById("nblu-offer-terms");
const initial=new URLSearchParams(location.search).get("plan");
if(initial&&PLANS[initial])select.value=initial;
const selected=()=>PLANS[select.value];
function render(){
  const item=selected();
  if(!item)return;
  price.textContent=item.price;
  desc.textContent=item.desc;
  terms.textContent=item.terms;
  button.disabled=!item.plan||!consent.checked;
  consent.disabled=!item.plan;
  status.textContent=item.plan
    ?"Checkout remains held until verified for your account. Review the exact package and check eligibility."
    :"This package is in the current catalog, but paid checkout for it is not connected yet. You will not be charged.";
}
select.addEventListener("change",()=>{consent.checked=false;render();});
consent.addEventListener("change",render);
render();
const returnParams=new URLSearchParams(location.search);
const returned=returnParams.get("school_payment");
const receiptButton=document.getElementById("nblu-receipt");
const returnSession=returnParams.get("session_id")||"";
if(returned==="return"||returned==="cancelled"){
  consent.checked=false; consent.disabled=true; button.disabled=true; select.disabled=true;
  if(receiptButton&&returned==="return"&&/^cs_live_[A-Za-z0-9]+$/.test(returnSession))receiptButton.hidden=false;
  status.textContent=returned==="return"?"Checkout returned. Only a verified NBL payment receipt and enrollment can unlock your class. Open the campus using the same account. Do not pay again; contact NBL if access is missing.":"Checkout was cancelled or interrupted. Do not pay again until NBL confirms the existing attempt status.";
}
function signInUrl(){
  const returnTo=new URL("/pricing.html#university",location.origin);
  returnTo.searchParams.set("plan",select.value);
  return ACCOUNTS+"/sign-in?redirect_url="+encodeURIComponent(returnTo.href);
}
function getClerk(){
  return new Promise(async(resolve,reject)=>{
    try{
      if(!window.Clerk){
        const domain=atob(PUBLISHABLE_KEY.split("_")[2]).replace(/\$$/,"");
        const script=document.createElement("script");
        script.src="https://"+domain+"/npm/@clerk/clerk-js@6/dist/clerk.browser.js";
        script.async=true;
        script.crossOrigin="anonymous";
        script.setAttribute("data-clerk-publishable-key",PUBLISHABLE_KEY);
        script.onerror=()=>reject(new Error("NBL account service could not load."));
        script.onload=async()=>{
          try{await window.Clerk.load();resolve(window.Clerk);}
          catch(error){reject(error);}
        };
        document.head.append(script);
      }else{
        await window.Clerk.load();
        resolve(window.Clerk);
      }
    }catch(error){reject(error);}
  });
}
receiptButton?.addEventListener("click",async()=>{
  if(returned!=="return"||!/^cs_live_[A-Za-z0-9]+$/.test(returnSession))return;
  receiptButton.disabled=true;
  status.textContent="Checking your signed NBL payment receipt…";
  try{
    const clerk=await getClerk();
    if(!clerk.isSignedIn||!clerk.session){
      // Preserve only the current same-origin return path; no API call until signed in.
      location.assign(ACCOUNTS+"/sign-in?redirect_url="+encodeURIComponent(location.href));return;
    }
    const token=await clerk.session.getToken();
    if(!token)throw Error("Your account is not ready. Do not pay again.");
    const response=await fetch(GATEWAY+"/billing/school-payment-status",{
      method:"POST",headers:{"authorization":"Bearer "+token,"content-type":"application/json"},cache:"no-store",
      body:JSON.stringify({sessionId:returnSession})
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok||data.ok!==true)throw Error("Receipt cannot be verified right now. Do not pay again.");
    status.textContent=data.state==="paid"?(data.enrollmentRecorded?"Verified payment receipt and enrollment are recorded for this account. Open the campus; LOCKE separately verifies classroom access.":"Verified payment receipt is recorded for this account. Enrollment is not confirmed. Contact NBL; do not pay again."):data.state==="reversed"?"This purchase has a recorded reversal. Contact NBL about the receipt; do not pay again.":"No verified payment receipt for this account and session is available yet. Do not pay again; contact NBL if needed.";
  }catch(error){status.textContent=error?.message||"Receipt verification unavailable. Do not pay again.";}
  finally{receiptButton.disabled=false;}
});
function trustedStripe(url){
  try{
    const u=new URL(url);
    if(u.protocol!=="https:"||u.hostname!=="checkout.stripe.com"||u.username||u.password||u.port)return null;
    return u.href;
  }catch{return null;}
}
async function start(event){
  event.preventDefault();
  const item=selected();
  if(!item||item.plan!=="full_foundation"||!consent.checked||returned==="return"||returned==="cancelled")return;
  button.disabled=true;
  status.textContent="Connecting to your NBL account…";
  try{
    const clerk=await getClerk();
    if(!clerk.isSignedIn||!clerk.session){
      status.textContent="Sign in or create your NBL account to continue.";
      location.assign(signInUrl());return;
    }
    if(!item.plan){
      status.textContent="This verified package is not yet connected to an approved payment route. Nothing was charged.";
      return;
    }
    const token=await clerk.session.getToken();
    if(!token)throw Error("Your NBL session is still connecting. Try again.");
    status.textContent="Checking availability of the selected secure checkout…";
    const response=await fetch(GATEWAY+"/billing/checkout",{
      method:"POST",headers:{"authorization":"Bearer "+token,"content-type":"application/json"},
      body:JSON.stringify({plan:item.plan,schoolConsent:consent.checked===true,schoolOfferVersion:"campus_grey_v2"}),cache:"no-store"
    });
    const data=await response.json().catch(()=>({}));
    if(!response.ok){
      status.textContent=data.message||"This tuition checkout is not available yet. No charge was started.";
      return;
    }
    if(data.route==="already_owned"){
      status.textContent="Your NBL account already owns this package. No additional payment was started.";
      return;
    }
    const url=data.route==="stripe_checkout_session"&&data.plan==="full_foundation"&&data.packageKey==="PACKAGE.UNIVERSITY.FULL_FOUNDATION"?trustedStripe(data.checkoutUrl||""):null;
    if(!url){
      status.textContent="Secure payment could not be opened. No new payment was started.";
      return;
    }
    location.assign(url);
  }catch(error){
    status.textContent=error?.message||"NBL sign-in or checkout is temporarily unavailable.";
  }finally{
    button.disabled=!selected()?.plan||!consent.checked||returned==="return"||returned==="cancelled";
  }
}
document.getElementById("nblu-one-entry").addEventListener("submit",event=>{void start(event);});
})();
