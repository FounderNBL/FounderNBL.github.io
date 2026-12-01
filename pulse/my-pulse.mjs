// My Pulse — private resident headquarters within the EXISTING Pulse app.
// This file never reads Gmail, social tokens or private messages. Each link
// opens the provider's existing authenticated feature. Beans drafts on demand;
// only the resident may submit, send or publish through the normal controls.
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
function openInbox(){
  const native=$("#pulseUnifiedInboxNav");
  if(native&&!native.hidden){native.click();say("Opening your existing private Pulse Connect inbox.");}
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
if(dashboard){
  dashboard.addEventListener("click",event=>{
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
    if(event.detail?.view==="mypulse")syncIdentity();
  });
  for(const el of [$("#identity"),$("#identityHandle"),$("#identityAvatar"),$("#socialApp")]){
    if(el)new MutationObserver(syncIdentity).observe(el,{
      attributes:true,attributeFilter:["hidden","src"],childList:true,characterData:true,subtree:el.id==="identityHandle"
    });
  }
  syncIdentity();
}
