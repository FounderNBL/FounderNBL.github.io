// NBL AI website assistant switch. Reuse the existing resident text controller,
// not a Pulse view, feed, social token, new provider, or payment rail.
import {mountPulseNovaResident} from "./pulse/my-pulse-nova-resident.mjs";

export function mountNblAiNovaSwitch(panel,{beforeSwitch=()=>{},close=()=>{},mountResident=mountPulseNovaResident,observe=globalThis.MutationObserver}={}){
 if(!panel||panel.dataset.nblAiPaired==="true")return null;
 const d=panel.ownerDocument,beans=panel.querySelector(".nbl-beans-card"),title=beans?.querySelector(".nbl-beans-title-wrap > div");
 if(!beans||!title)return null;
 const el=(tag,text,cls)=>{const n=d.createElement(tag);if(text!==undefined)n.textContent=text;if(cls)n.className=cls;return n;};
 const button=(text,label)=>{const b=el("button",text,"nbl-ai-switch-button");b.type="button";b.setAttribute("aria-label",label);return b;};
 const toNova=button("Nova","Switch to Nova");toNova.setAttribute("aria-controls","nbl-ai-nova-card");
 const nova=el("section",undefined,"nbl-beans-card nbl-ai-nova-card");nova.id="nbl-ai-nova-card";nova.hidden=true;nova.setAttribute("role","dialog");nova.setAttribute("aria-modal","true");nova.setAttribute("aria-labelledby","nbl-ai-nova-title");
 const head=el("header",undefined,"nbl-ai-nova-head");
 const art=el("img");art.src="/pulse/assets/nova/nova-idle.webp";art.alt="Nova";art.width=88;art.height=88;
 const name=el("div"),brand=el("p","NBL AI"),heading=el("h2","Nova");heading.id="nbl-ai-nova-title";name.append(brand,heading);
 const back=button("Beans","Switch to Beans"),exit=button("✕","Close NBL AI");head.append(art,name,back,exit);
 const host=el("div",undefined,"nbl-ai-nova-resident");host.dataset.nblNovaResident="held";
 const account=el("a","Manage NBL account");account.href="/account.html";account.className="nbl-ai-account-link";
 nova.append(head,host,account);panel.append(nova);title.append(toNova);panel.dataset.nblAiPaired="true";panel.dataset.nblAiAssistant="beans";
 const css=d.createElement("link");css.rel="stylesheet";css.href="/nbl-ai-nova-switch.css?v=20270101-paired-ai";d.head.append(css);
 let client=null,active=false;
 const restore=({focus=false}={})=>{if(!active)return;active=false;panel.dataset.nblAiAssistant="beans";client?.clearView();nova.hidden=true;beans.hidden=false;panel.setAttribute("aria-label","Beans AI assistant");if(focus&&!panel.hidden)toNova.focus();};
 toNova.addEventListener("click",()=>{
  if(active||panel.hidden)return;beforeSwitch();
  if(!client)client=mountResident(host,{surface:"nbl-ai"});
  if(!client)return;
  active=true;panel.dataset.nblAiAssistant="nova";beans.hidden=true;nova.hidden=false;panel.setAttribute("aria-label","Nova AI assistant");
  back.focus();void client.check();
 });
 back.addEventListener("click",()=>restore({focus:true}));
 exit.addEventListener("click",()=>{restore();close();});
 if(observe)new observe(()=>{if(panel.hidden)restore();}).observe(panel,{attributes:true,attributeFilter:["hidden"]});
 return Object.freeze({toNova,back,nova,beans,restore,get active(){return active;}});
}
