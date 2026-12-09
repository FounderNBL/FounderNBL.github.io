const runtime="/pulse/?runtime=1";
const destinations={pulse:"/pulse/connect/",ig:"/pulse/connect/?instagram_dm=1",fb:runtime+"#manageBusinessAssets",tt:"/pulse/tiktok-callback.html",gm:"/messenger/#gmail"};
const go=url=>location.assign(url);
const q=(s)=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)];
function view(name){const v=q("#view-"+name);if(!v)return;qa(".view").forEach(e=>e.classList.toggle("active",e===v));qa("[data-view],[data-nav]").forEach(e=>{const yes=(e.dataset.view||e.dataset.nav)===name;e.classList.toggle("active",yes);if(e.hasAttribute("aria-selected"))e.setAttribute("aria-selected",String(yes));});window.scrollTo(0,0);}
qa("[data-nav],[data-goto]").forEach(e=>e.addEventListener("click",()=>{const n=e.dataset.nav||e.dataset.goto;if(e.dataset.plat){go(destinations[e.dataset.plat]);return;}view(n);if(e.dataset.filter)filter(e.dataset.filter);}));
 function filter(key){qa("#inbox-list [data-plat]").forEach(e=>e.hidden=key!=="all"&&e.dataset.plat!==key);qa(".chip[data-filter]").forEach(e=>e.setAttribute("aria-pressed",String(e.dataset.filter===key)));}
 qa(".chip[data-filter]").forEach(e=>e.addEventListener("click",()=>filter(e.dataset.filter)));
 qa("[data-tool]").forEach(e=>e.addEventListener("click",()=>go(e.textContent.includes("Live")?runtime+"&view=live":e.textContent.includes("Image")?"/still.html":e.textContent.includes("Beat")?runtime+"&compose=1":"/studio/")));

