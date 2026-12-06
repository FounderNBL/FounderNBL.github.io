// Isolated visual navigation only. No mock account data or provider calls.
const page=document.body.dataset.visualPage;
const runtime="/pulse/?runtime=1",home="/pulse/home/",connect="/pulse/connect/",my="/pulse/my-pulse/";
const go=url=>location.assign(url);
const q=(s)=>document.querySelector(s),qa=s=>[...document.querySelectorAll(s)];
function view(name){const v=q("#view-"+name);if(!v)return;qa(".view").forEach(e=>e.classList.toggle("active",e===v));qa("[data-view],[data-nav]").forEach(e=>{const yes=(e.dataset.view||e.dataset.nav)===name;e.classList.toggle("active",yes);if(e.hasAttribute("aria-selected"))e.setAttribute("aria-selected",String(yes));});window.scrollTo(0,0);}
function bind(id,fn){q("#"+id)?.addEventListener("click",fn);}
if(page==="pulse"){
 const create=()=>q("#createSheet")?.classList.add("open");
 qa("[data-view]").forEach(e=>e.addEventListener("click",()=>{const name=e.dataset.view;if(name==="messages")go(connect);else view(name);if(e.dataset.scroll)q("#savedAnchor")?.scrollIntoView();}));
 qa("[data-scroll]:not([data-view])").forEach(e=>e.addEventListener("click",()=>{view("menu");q("#savedAnchor")?.scrollIntoView();}));
 for(const id of ["createBtnTop","createBtnMobile"])bind(id,create);
 for(const id of ["composerOpen","quickPhoto","coPost"])bind(id,()=>go(runtime+"&compose=1"));
 for(const id of ["quickLive","goLiveBtn","coLive"])bind(id,()=>go(runtime+"&view=live"));
 for(const id of ["quickReel","coReel"])bind(id,()=>go("/studio/"));
 qa("[data-close]").forEach(e=>e.addEventListener("click",()=>q("#createSheet")?.classList.remove("open")));
 qa("[data-toast]").forEach(e=>e.addEventListener("click",()=>go(e.textContent.toLowerCase().includes("profile")?"/account.html":my)));
 q("#searchInput")?.addEventListener("keydown",e=>{if(e.key==="Enter")go(runtime);});
 const theme=localStorage.getItem("pulse-appearance")||"auto";
 document.documentElement.dataset.theme=theme;
 qa("[data-theme-set]").forEach(e=>{e.classList.toggle("on",e.dataset.themeSet===theme);e.addEventListener("click",()=>{const t=e.dataset.themeSet;document.documentElement.dataset.theme=t;localStorage.setItem("pulse-appearance",t);qa("[data-theme-set]").forEach(x=>x.classList.toggle("on",x===e));});});
}
if(page==="connect"){bind("newBtn",()=>go(runtime+"&messages=1"));bind("bellBtn",()=>go(runtime));bind("backBtn",()=>document.body.classList.remove("in-chat"));}
if(page==="my"){
 qa("[data-nav],[data-goto]").forEach(e=>e.addEventListener("click",()=>{const n=e.dataset.nav||e.dataset.goto;if(e.dataset.plat){go(e.dataset.plat==="gm"?"/messenger/#gmail":runtime+"&messages=1");return;}view(n);if(e.dataset.filter)filter(e.dataset.filter);}));
 function filter(key){qa("#inbox-list [data-plat]").forEach(e=>e.hidden=key!=="all"&&e.dataset.plat!==key);qa(".chip[data-filter]").forEach(e=>e.setAttribute("aria-pressed",String(e.dataset.filter===key)));}
 qa(".chip[data-filter]").forEach(e=>e.addEventListener("click",()=>filter(e.dataset.filter)));
 qa("[data-tool]").forEach(e=>e.addEventListener("click",()=>go(e.textContent.includes("Live")?runtime+"&view=live":e.textContent.includes("Image")?"/still.html":e.textContent.includes("Beat")?runtime+"&compose=1":"/studio/")));
}

// Unwired actions must not masquerade as working controls.
for(const id of ["attachBtn","emojiBtn","micBtn","sendBtn","coStory"]){const control=q("#"+id);if(control)control.disabled=true;}
const story=q("#coStory .co-sub");if(story)story.textContent="Unavailable here";
