// My Pulse — private resident headquarters within the EXISTING Pulse app.
// This file never reads Gmail, social tokens or private messages. Each link
// opens the provider's existing authenticated feature. Beans drafts on demand;
// only the resident may submit, send or publish through the normal controls.
//
// Integration (2026-12-01): the five workspaces (Home / Inbox / Create &
// Publish / Beans / Profile & Connections) are a My Pulse-internal tab bar
// over the existing cards and surfaces — the global bottom bar
// (Home/Watch/Create/Live/Messages) is untouched. Connection statuses are
// read live by my-pulse-status.mjs; Beans switches and drafts are real
// records through nbl-my-pulse (my-pulse-beans.mjs). No frozen labels,
// no sample content, no other resident's data.
import { mountMyPulseStatus } from "./my-pulse-status.mjs";
import { mountBeansPermissions, mountMyPulseDrafts } from "./my-pulse-beans.mjs?v=20261203-native-publish-v3";
const $=s=>document.querySelector(s);
const dashboard=$("#myPulseView");
const status=$("#myPulseStatus");
const promptByTask={
  "inbox":"Beans, check my connected Gmail for unread messages and summarize them if this signed-in NBL account has already granted read access. Help me with my Pulse Connect inbox too, but do not invent access to private messages you cannot actually read. Do not open unconnected accounts, send replies, delete or change messages.",
  "reply":"Beans, help me write a reply to a message. Ask me to share or select the message first. Draft it for my review; do not send it.",
  "profile":"Beans, help me improve my NBL Pulse profile and bio. Suggest an introduction and image ideas. Do not change the profile until I approve.",
  "beat":"Beans, help me prepare a new NBL Pulse Beat: suggest a caption and visual concept. I will approve it and press Publish Beat myself.",
  "image":"Beans, help me create an image for Pulse with available NBL image tools. Ask for the creative details you need; if generation requires credits, show the cost before taking action. Do not buy, upload or publish without my approval.",
  "short":"Beans, help me make a vertical short or reel using available NBL creation tools. Start with a hook, script, shot list and caption, and use existing media tools only if they are actually available to me. Do not spend credits or publish without my approval."
};
const say=message=>{if(status)status.textContent=message;};
function syncIdentity(){
  if(!dashboard||$("#socialApp")?.hidden)return;
  const handle=$("#identityHandle")?.textContent?.trim();
  const name=$("#myPulseIdentity");
  if(name)name.textContent=handle||"Your signed-in NBL account";
  const original=$("#identityAvatar");
  const avatar=$("#myPulseAvatar");
  if(original&&avatar)avatar.src=original.currentSrc||original.src;
}
function openComposer(){
  const open=$("#pulseComposerTriggerBtn");
  if(open){open.click();say("Your original Pulse Beat composer is open. Review before publishing.");}
  else say("The Beat composer is unavailable on this page.");
}
function openStudio(mode){
  const trigger=mode==="profile"?$("#psOpenProfile"):$("#psOpenMenu");
  if(trigger){trigger.click();say(mode==="profile"?"Profile picture editor opened.":"Pulse Studios opened. Your edits stay under your control.");}
  else say("Pulse Studios is unavailable right now.");
}
function openInbox(provider="pulse"){
  const native=$("#pulseUnifiedInboxNav");
  if(native&&!native.hidden){native.click();if(provider!=="pulse")document.querySelector(`#pulseUnifiedInbox [data-pulse-inbox="${provider}"]`)?.click();say("Opening your existing private Pulse Connect inbox.");}
  else location.assign("/messenger/");
}
function openBeans(task){
  const prompt=promptByTask[task];
  if(!prompt)return;
  const toggle=$(".nbl-world-beans-toggle");
  const panel=$("#nbl-beans-panel");
  if(!toggle||!panel){say("Beans is unavailable on this page. Open Beans from the NBL site header.");return;}
  if(panel.hidden)toggle.click();
  // Switch to Beans, not Grey. Do not submit the prompt or call an API here.
  const beansMode=panel.querySelector('[data-nbl-chat-mode="beans"]');
  if(beansMode)beansMode.click();
  const input=panel.querySelector("#nbl-beans-input");
  if(!input){say("Beans's composer is not ready yet. Open Beans from the header.");return;}
  input.value=prompt;
  input.dispatchEvent(new Event("input",{bubbles:true}));
  input.focus();
  say("Beans is ready with your chosen draft request. Review it and press Send only if you want.");
}
// --- My Pulse-internal workspaces (Home / Inbox / Create / Beans / Profile).
// Tab bar only; the panels are the existing cards and surfaces, regrouped.
const WORKSPACES=["home","inbox","create","beans","profile"];
function selectWorkspace(name){
  if(!WORKSPACES.includes(name))name="home";
  for(const button of dashboard.querySelectorAll(".rail-btn[data-my-pulse-tab],.tab-btn[data-my-pulse-tab]")){
    button.setAttribute("aria-selected",button.dataset.myPulseTab===name?"true":"false");
  }
  for(const panel of dashboard.querySelectorAll("[data-my-pulse-panel]")){
    panel.hidden=panel.dataset.myPulsePanel!==name;
    panel.classList.toggle("active",!panel.hidden);
  }
}
// Live status results feed the Beans permission accounts: one switch group
// per account the live check found connected (plus Pulse itself, the
// resident's own account). A provider the live check could not verify
// never gets a switch group — no switch may imply access that was not read.
const CONNECTION_LABELS={checking:"Checking…",connected:"Connected",not_connected:"Not connected",unknown:"Unknown"};
function mirrorStatuses(results=[],checkedAt=null){
  for(const node of dashboard.querySelectorAll("[data-my-pulse-connection]")){
    const entry=results.find(r=>r.platform===node.dataset.myPulseConnection);
    const state=entry?.state||"checking";
    node.textContent=CONNECTION_LABELS[state]||"Unknown";
    node.className="status "+(state==="connected"?"st-ok":state==="unknown"?"st-warn":"st-off");
    node.title=entry?.note||"Checking current connection";
  }
  for(const node of dashboard.querySelectorAll("[data-my-pulse-checked]"))node.textContent=checkedAt?new Date(checkedAt).toLocaleTimeString([],{hour:"numeric",minute:"2-digit"}):"Checking…";
}
function filterInbox(provider="all"){
  const list=$("#myPulseInboxList");if(!list)return;
  for(const row of list.querySelectorAll("[data-my-pulse-platform]"))row.hidden=provider!=="all"&&row.dataset.myPulsePlatform!==provider;
  for(const chip of dashboard.querySelectorAll(".chip[data-my-pulse-filter]"))chip.setAttribute("aria-pressed",String(chip.dataset.myPulseFilter===provider));
}
let lastStatusResults=[];
let statusMount=null,beansMount=null,draftsMount=null,mounted=false;
function statusAccounts(){
  const accounts=[{provider:"pulse",label:"Pulse",accountRef:"Pulse"}];
  for(const r of lastStatusResults){
    if(r.platform==="pulse"||r.state!=="connected")continue;
    accounts.push({provider:r.platform,label:r.label,accountRef:r.label});
  }
  return accounts;
}
function mountIntegration(){
  if(!dashboard||$("#socialApp")?.hidden)return;
  if(mounted){mirrorStatuses();void statusMount.refresh();void draftsMount.refresh();return;}
  mounted=true;
  statusMount=mountMyPulseStatus({onChecked:results=>{
    lastStatusResults=results;
    mirrorStatuses(results,Date.now());
    if(beansMount)void beansMount.refresh();
  }});
  beansMount=mountBeansPermissions({getAccounts:statusAccounts});
  draftsMount=mountMyPulseDrafts({});
  void statusMount.refresh();
  void beansMount.refresh();
  void draftsMount.refresh();
}
if(dashboard){
  dashboard.addEventListener("click",event=>{
    const recheck=event.target.closest("[data-my-pulse-recheck]");
    if(recheck){if(!$("#socialApp")?.hidden){mirrorStatuses();void statusMount?.refresh();}return;}
    const provider=event.target.closest("[data-my-pulse-inbox]");
    if(provider){if($("#socialApp")?.hidden)return;const p=provider.dataset.myPulseInbox;if(p==="gmail")location.assign("/messenger/#gmail");else openInbox(p);return;}
    const chip=event.target.closest(".chip[data-my-pulse-filter]");if(chip){filterInbox(chip.dataset.myPulseFilter);return;}
    const tab=event.target.closest("[data-my-pulse-tab]");
    if(tab&&dashboard.contains(tab)){selectWorkspace(tab.dataset.myPulseTab);if(tab.dataset.myPulseTab==="inbox")filterInbox(tab.dataset.myPulseFilter||"all");return;}
    const button=event.target.closest("[data-my-pulse-action],[data-my-pulse-beans]");
    if(!button||!dashboard.contains(button))return;
    if($("#socialApp")?.hidden){say("Sign in to NBL before using your private dashboard.");return;}
    const action=button.dataset.myPulseAction;
    if(action==="compose")openComposer();
    else if(action==="studio")openStudio("post");
    else if(action==="photo")openStudio("profile");
    else if(action==="inbox")openInbox();
    else if(action==="myposts")$("#pulseMyBeatsNav")?.click();
    else if(action==="live")document.querySelector('.pulse-sidebar [data-view="live"]')?.click();
    else if(action==="connect")document.querySelector('.pulse-sidebar [data-view="messages"]')?.click();
    if(button.dataset.myPulseBeans)openBeans(button.dataset.myPulseBeans);
  });
  document.addEventListener("pulse:view-change",event=>{
    if(event.detail?.view==="mypulse"){syncIdentity();mountIntegration();}
  });
  for(const el of [$("#identity"),$("#identityHandle"),$("#identityAvatar"),$("#socialApp")]){
    if(el)new MutationObserver(()=>{syncIdentity();if(el.id==="socialApp"&&!el.hidden&&!dashboard.hidden)mountIntegration();}).observe(el,{
      attributes:true,attributeFilter:["hidden","src"],childList:true,characterData:true,subtree:el.id==="identityHandle"
    });
  }
  selectWorkspace("home");
  const greet=$("#myPulseGreeting");if(greet){const hour=new Date().getHours();greet.textContent=hour<12?"Good morning":hour<18?"Good afternoon":"Good evening";}
  syncIdentity();
  if(!dashboard.hidden&&!$("#socialApp")?.hidden)mountIntegration();
}
