// NBL AI website assistant switch. Reuse the existing resident text controller,
// not a Pulse view, feed, social token, new provider, or payment rail.
import {createPulseNovaResident} from "./pulse/my-pulse-nova-resident.mjs";

export function mountNblAiNovaSwitch(panel,{beforeSwitch=()=>{},close=()=>{},mountResident=mountNblAiNovaText,observe=globalThis.MutationObserver}={}){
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

// Direct assistant presentation only. All request, consent, allowance,
// identity, account-change and uncertain-outcome rules are the existing
// shared controller's responsibility. Do not fork the Pulse-owned source.
export function mountNblAiNovaText(host,{clientOptions={}}={}){
 const d=host.ownerDocument;
 const el=(tag,text)=>{const n=d.createElement(tag);if(text!==undefined)n.textContent=text;return n;};
 const button=text=>{const b=el("button",text);b.type="button";return b;};
 const status=el("p");status.setAttribute("role","status");status.setAttribute("aria-live","polite");
 const check=button("Check Nova access");
 const notice=el("div"),disclosure=el("p"),agreement=el("label"),confirm=el("input");confirm.type="checkbox";
 agreement.append(confirm,d.createTextNode(" I read and agree to the Nova text notice."));
 const accept=button("Accept Nova text consent"),revoke=button("Withdraw Nova text consent");
 notice.append(disclosure,agreement,accept,revoke);
 const chat=el("div"),thread=el("div"),input=el("textarea"),label=el("label","Ask Nova (text only)"),send=button("Send to Nova");
 input.id="nblAiNovaText";input.maxLength=6000;input.rows=3;label.htmlFor=input.id;thread.setAttribute("aria-live","polite");
 chat.append(thread,label,input,send);
 host.replaceChildren(status,check,notice,chat,el("p","Nova text only. Creative equipment and social actions are not enabled here."));
 let previous=null;
 const paint=state=>{
  status.textContent=state.message;check.disabled=state.busy;
  notice.hidden=!state.notice;disclosure.textContent=state.notice?.text??"";
  agreement.hidden=state.status!=="consent_required";accept.hidden=agreement.hidden;
  if(state.status!==previous)confirm.checked=false;
  accept.disabled=state.busy||!confirm.checked;revoke.hidden=!state.consentActive;revoke.disabled=state.busy;
  chat.hidden=state.status!=="ready"&&!state.turns.length;
  input.disabled=send.disabled=state.busy||state.status!=="ready"||state.uncertain;
  if(state.status==="unchecked"||state.status==="signed_out")input.value="";
  thread.replaceChildren(...state.turns.map(t=>el("p",(t.role==="nova"?"Nova: ":"You: ")+t.text)));
  previous=state.status;
 };
 const client=createPulseNovaResident({...clientOptions,onChange:paint});
 let boundClerk=null;
 const sync=()=>{const clerk=globalThis.window?.Clerk;if(clerk&&clerk!==boundClerk&&typeof clerk.addListener==="function"){boundClerk=clerk;clerk.addListener(()=>{input.value="";client.sync();});}return client.sync();};
 const refresh=()=>{sync();return client.check();};
 const clear=()=>{input.value="";client.clearView();};
 confirm.addEventListener("change",()=>{accept.disabled=!confirm.checked||client.state.busy;});
 check.addEventListener("click",()=>void refresh());
 accept.addEventListener("click",()=>{if(confirm.checked)void client.consent(true).then(s=>{if(s.consentActive&&!s.uncertain)void refresh();});});
 revoke.addEventListener("click",()=>void client.consent(false));
 send.addEventListener("click",()=>{const text=input.value;if(!text.trim()||input.disabled)return;input.value="";void client.send(text);});
 d.addEventListener?.("visibilitychange",()=>{if(d.hidden)clear();else sync();});globalThis.addEventListener?.("pagehide",clear);
 paint(client.state);sync();
 return Object.freeze({check:refresh,clearView:clear});
}
