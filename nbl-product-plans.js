(()=>{
  "use strict";
  const plans=Object.freeze({
    free:Object.freeze({name:"Free Beans trial",price:"$0",status:"LIVE",replies:"Seven days or up to 20 successful replies, whichever comes first. Basic intelligence only. No card required and no daily reset."}),
    beans:Object.freeze({name:"Legacy Beans Starter",price:"$4.99 / 7 days",status:"LEGACY",replies:"Existing authorized Starter schedules only. Not offered to new accounts; cancellation remains available for pending or scheduled legacy authorizations.",renewal:"Existing contracts retain their approved terms."}),
    allInOne:Object.freeze({name:"NBL Basic",price:"$24.99/month",status:"LIVE",replies:"Beans and eligible NBL services within monthly plan allowances",images:"Included where enabled under plan allowances",videos:"Included where enabled under plan allowances",searches:"Included within plan limits, not billed per ordinary search",voice:"Included where enabled under plan allowances"}),
    nblPlus:Object.freeze({name:"NBL Plus",price:"$40/month",status:"LIVE",benefits:"Higher allowances, targeted at twice NBL Basic for eligible services."}),
    foundersDeluxe:Object.freeze({name:"Founder’s Deluxe",price:"$100/month",status:"LIVE",benefits:"Highest membership tier with generous eligible-service use, subject to fair-use and provider caps."}),
    beansUniversity:Object.freeze({name:"NBL University + Grey",price:"$14.99/month"}),
    foundationStudentContinuation:Object.freeze({name:"Foundation Student Continuation",price:"$9.99/month"}),
    foundationUniversity:Object.freeze({name:"Foundation + University (first month)",price:"$34.99 one-time"}),
    getMore:Object.freeze({name:"Get More",price:"$9.99 one-time",replies:"+500 successful replies",expiry:"Purchased reply balance does not expire."}),
    nblUsage:Object.freeze({name:"NBL Usage — Manual Credit Top-Up",price:"$10 minimum top-up",credits:"700 NBL Usage credits per $10 (proposed)",expiry:"Purchased usage credits do not expire.",checkoutStatus:"Held until payment, wallet and debit verification."}),
    foundationProgram:Object.freeze({name:"Foundation Materials + First Month of Beans",price:"$29.99 one-time",renewal:"University is under construction and new school payments are closed."}),
    guidedFoundation:Object.freeze({name:"Guided Foundation",price:"$54.99 one-time"}),
    fullFoundation:Object.freeze({name:"Guided Foundation",price:"$54.99 one-time"}),
    fullNbluDiy:Object.freeze({name:"Full NBLU Experience — Digital DIY",price:"$184.99 one-time"}),
    fullNblu:Object.freeze({name:"Full NBLU Experience",price:"$449.99 one-time"}),
    nbluContinuation:Object.freeze({name:"Full NBLU Owner Continuation",price:"$14.99/month"}),
    studiosCredits:Object.freeze({name:"NBL Studios Credits",price:"$8.99 one-time",credits:"500 NBL Studios Credits"}),
    studiosSupport:Object.freeze({name:"Support NBL Studios Fund",price:"$1.00 minimum",credits:"0 personal Studio Credits"})
  });
  window.NBL_PRODUCT_PLANS=plans;
  const valueFor=path=>path.split(".").reduce((value,key)=>value?.[key],plans);
  document.querySelectorAll("[data-nbl-plan-value]").forEach(element=>{
    const value=valueFor(element.dataset.nblPlanValue);
    if(typeof value==="string") element.textContent=value;
  });
})();
