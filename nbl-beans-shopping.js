(()=>{
"use strict";
// Shopping guide. Private balances render only in the NBL Bank.
const panel=document.getElementById("nbl-beans-panel");
if(!panel||panel.querySelector("[data-nbl-beans-bag]"))return;
const drawerScroll=panel.querySelector(".nbl-chat-drawer-scroll");
const history=panel.querySelector(".nbl-chat-drawer-history");
if(!drawerScroll||!history)return;
const bagDetails=document.createElement("details");
bagDetails.className="nbl-beans-bag-explore";
// Keep existing Explore NBL Worlds unique for browser automation/accessibility.
bagDetails.style.cssText="border:1px solid rgba(239,198,111,.3);border-radius:12px;margin:12px 0;padding:10px;color:inherit;";

bagDetails.dataset.nblBeansBag="true";
bagDetails.innerHTML=[
  '<summary>▤ My Bag &amp; spending <span aria-hidden="true">⌄</span></summary>',
  '<div class="nbl-beans-bag-helper">',
  '<p data-nbl-beans-bag-status role="status" aria-live="polite">Open to check your Bag and Beans subscription safely.</p>',
  '<nav aria-label="Beans shopping and spending help">',
  '<a href="/customer-bank.html#balances">My Bank &amp; balance</a>',
  '<a href="/customer-bank.html#membership-card">Beans membership &amp; billing</a>',
  '<a href="/pricing.html">See NBL prices</a>',
  '<a href="/pulse/">Pulse</a>',
  '<a href="/books.html">Books</a>',
  '<a href="https://new-beansland.myshopify.com">Clothing shop</a>',
  '</nav></div>'
].join("");
drawerScroll.insertBefore(bagDetails,history);
bagDetails.addEventListener("toggle",async()=>{
  if(!bagDetails.open){
    bagDetails.querySelector("[data-nbl-beans-bag-status]").textContent="Open to check your Bag and Beans subscription safely.";
    return;
  }
  const status=bagDetails.querySelector("[data-nbl-beans-bag-status]");
  status.textContent=window.Clerk?.isSignedIn
    ?"Open NBL Account Center for your signed-in balances, Beanies usage and membership. Beans does not duplicate private account records."
    :"Sign in, then open NBL Account Center for your balances, usage and membership. No money is moved from this guide.";
});


})();
