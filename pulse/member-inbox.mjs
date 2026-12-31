import * as pulseStatus from "./my-pulse-status.mjs";
// A cached copy of the existing status module may not have the avatar export yet.
const renderMemberAvatar = pulseStatus.renderMemberAvatar ?? ((host, _raw, fallback) => {
  if (host) host.textContent = fallback;
});
// Pulse member DMs use the existing NBL Social private-message backend.
// Messages remain private; no Stream Feed posts, Meta tokens or Beans credits.
const node=(tag,cls,text)=>{
 const el=document.createElement(tag);
 if(cls)el.className=cls;
 if(text!==undefined)el.textContent=String(text);
 return el;
};
let openInbox=null,openMemberThread=null;
export function showPulseMemberInbox(handle=""){
 if (!openInbox && location.pathname === "/pulse/home/") {
  const url = new URL("/pulse/connect/", location.origin);
  if (handle) url.searchParams.set("dm", handle);
  location.assign(url.href);
  return;
 }
 if(openInbox){
  document.dispatchEvent(new CustomEvent("pulse:member-inbox-open"));
  void openInbox(handle);
 }
}
export function showPulseMemberThread(id){
 if(openMemberThread&&/^[0-9a-f-]{36}$/i.test(String(id)))void openMemberThread(String(id));
}
// Avatar initial from the real handle only: no photos are invented.
const initial=label=>(String(label||"").replace(/^@/,"").trim().charAt(0)||"?").toUpperCase();
// Day divider label for a message timestamp: Today, Yesterday, or the date.
const dayLabel=value=>{
 const time=Date.parse(String(value||""));
 if(!Number.isFinite(time))return "";
 const day=new Date(time),now=new Date();
 const start=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();
 const diff=Math.round((start(now)-start(day))/86400000);
 if(diff===0)return "Today";
 if(diff===1)return "Yesterday";
 return day.toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
};
export function mountMemberInbox(invoke,getActor=()=>null){
 const panel=document.querySelector("#pulseMemberInbox");
 const nav=document.querySelector("#pulseMemberInboxNav");
 if(!panel||!nav||panel.dataset.mounted==="true")return;
 panel.dataset.mounted="true";nav.hidden=false;
 const list=panel.querySelector("#pulseMemberThreads");
 const transcript=panel.querySelector("#pulseMemberMessages");
 const heading=panel.querySelector("#pulseMemberThreadTitle");
 const status=panel.querySelector("#pulseMemberMsgStatus");
 const newHandle=panel.querySelector("#pulseMemberHandle");
 const compose=panel.querySelector("#pulseMemberReplyForm");
 const input=panel.querySelector("#pulseMemberReplyText");
 const send=compose.querySelector("button[type=submit]");
 const reload=panel.querySelector("#pulseMemberRefresh");
 const back=panel.querySelector("#pulseMemberBack");
 const chatAvatar=panel.querySelector("#pulseMemberChatAvatar");
 const windowBar=panel.querySelector("#pulseMemberWindowBar");
 const hint=panel.querySelector("#pulseMemberComposerHint");
 const detailProfile=panel.querySelector("#pulseMemberDetailProfile");
 const detailAvatar=panel.querySelector("#pulseMemberDetailAvatar");
 const detailName=panel.querySelector("#pulseMemberDetailName");
 const detailHandle=panel.querySelector("#pulseMemberDetailHandle");
 let current=null,threads=[],loading=false,sending=false,readVersion=0;
 const deleting=new Set(),removed=new Set(),reporting=new Set(),reported=new Set();
 // Safety parity with native Pulse Connect / Messenger: mute, block and
 // report use the same existing nbl-social actions. No new backend/store.
 let safetyBusy=false;
 const blockedHandles=new Set();
 const details=panel.querySelector("#pulseMemberDetails");
 const safety=node("div","pulse-connect-safety");
 const safetyLabel=node("p","pulse-connect-sec-label","Safety");
 const muteButton=node("button","btn small","Mute conversation");
 const blockButton=node("button","btn small","Block");
 muteButton.type="button";blockButton.type="button";
 muteButton.hidden=true;blockButton.hidden=true;
 safety.append(safetyLabel,muteButton,blockButton);
 if(details)details.append(safety);else panel.append(safety);
 const peerHandleOf=thread=>/^[A-Za-z0-9_-]{2,64}$/.test(String(thread?.peer?.handle||""))?String(thread.peer.handle):"";
 function paintSafety(thread){
  const handle=peerHandleOf(thread);
  muteButton.hidden=!thread;
  muteButton.textContent=thread?.muted?"Unmute conversation":"Mute conversation";
  muteButton.disabled=safetyBusy||!thread;
  blockButton.hidden=!handle;
  blockButton.textContent=handle?(blockedHandles.has(handle)?"Unblock @"+handle:"Block @"+handle):"Block";
  blockButton.disabled=safetyBusy||!handle;
 }
 const say=text=>{status.textContent=String(text);if(hint)hint.textContent="";};
 const service=body=>invoke(body);
 async function readThread(id){
  if(!/^[0-9a-f-]{36}$/i.test(id))return;
  const active=current=id,actor=getActor(),version=++readVersion;
  const nearBottom=transcript.scrollHeight-transcript.scrollTop-transcript.clientHeight<120;
  const prevScroll=transcript.scrollTop;
  const data=await service({action:"list_messages",threadId:id,limit:100});
  if(current!==active||panel.hidden||getActor()!==actor||version!==readVersion)return;
  transcript.replaceChildren();
  if(!Array.isArray(data.messages)||!data.messages.length)transcript.append(node("p","social-meta","No messages yet."));
  // The open thread's peer, from the loaded thread list, drives the chat
  // header name/avatar and the details-rail profile. No handle is invented.
  const peer=threads.find(t=>t.id===active);
  const peerLabel=peer?(peer.contactNickname||peer.peer?.handle||"NBL member"):"NBL member";
  let lastDay="";
  for(const m of data.messages||[]){
   const label=m.sender?.handle?"@"+m.sender.handle:"NBL member";
   const outgoing=Boolean(actor&&m.sender?.userId===actor);
   const day=dayLabel(m.createdAt);
   if(day&&day!==lastDay){transcript.append(node("div","pulse-day-divider",day));lastDay=day;}
   // The signed-in resident's own messages are the outgoing bubbles, so
   // they take the panel's network color (Pulse purple here).
   const box=node("article","pulse-ig-message"+(outgoing?" pulse-ig-outgoing":""));
   const time=m.createdAt&&Number.isFinite(Date.parse(m.createdAt))?new Date(m.createdAt).toLocaleString():"";
   const deleted=m.deleted||removed.has(actor+":"+m.id);
   const body=node("div","pulse-ig-message-body");
   body.append(node("strong",null,label),node("small","social-meta",time),node("p",null,deleted?"[Message removed]":String(m.body||"")));
   // Only expose a delete action for the signed-in message sender; server
   // independently verifies the caller and never trusts this browser check.
   if(actor&&m.sender?.userId===actor&&!deleted&&/^[0-9a-f-]{36}$/i.test(String(m.id||""))){
    const button=node("button","btn small","Delete message");
    button.type="button";button.disabled=deleting.has(m.id);
    button.addEventListener("click",async()=>{
     if(getActor()!==actor||current!==active||deleting.has(m.id)||removed.has(actor+":"+m.id))return;
     if(!window.confirm("Remove this message for everyone in the conversation?"))return;
     deleting.add(m.id);button.disabled=true;
     try{
      const result=await service({action:"delete_message",messageId:m.id,threadId:active});
      if(result.deleted!==true)throw Error("Deletion was not confirmed.");
      if(getActor()!==actor)return;
      removed.add(actor+":"+m.id);
      if(current===active&&!panel.hidden){
       box.querySelector("p").textContent="[Message removed]";
       button.remove();
       await readThread(active).catch(()=>{});say("Message removed for everyone.");
      }
     }catch(e){
      if(getActor()===actor&&current===active)say("Message not removed: "+String(e.message||"Unavailable").slice(0,120));
     }finally{deleting.delete(m.id);button.disabled=false;}
    });
    body.append(button);
   }
   // Report is for incoming messages only, same contract as native:
   // server verifies thread membership and stores the allegation for review.
   if(actor&&!outgoing&&!deleted&&/^[0-9a-f-]{36}$/i.test(String(m.id||""))){
    const already=reported.has(actor+":"+m.id);
    const button=node("button","btn small",already?"Reported":"Report message");
    button.type="button";button.disabled=already||reporting.has(m.id);
    button.addEventListener("click",async()=>{
     if(getActor()!==actor||current!==active||reporting.has(m.id)||reported.has(actor+":"+m.id))return;
     const reason=String(window.prompt("Why are you reporting this message? The NBL safety team reviews reports.","")||"").trim().slice(0,500);
     if(!reason)return;
     reporting.add(m.id);button.disabled=true;
     try{
      const result=await service({action:"report",messageId:m.id,reason});
      if(result.reported!==true)throw Error("Report was not confirmed.");
      if(getActor()!==actor)return;
      reported.add(actor+":"+m.id);button.textContent="Reported";
      if(current===active&&!panel.hidden)say("Report sent. The safety team will review it. You can also block this member in Safety.");
     }catch(e){
      if(getActor()===actor&&current===active)say("Report not sent: "+String(e.message||"Unavailable").slice(0,120));
     }finally{reporting.delete(m.id);button.disabled=reported.has(actor+":"+m.id);}
    });
    body.append(button);
   }
   // Incoming bubbles carry the sender's real-handle initial.
   if(!outgoing){
    const avatar=node("span","pulse-net-avatar pulse-ig-message-avatar",initial(m.sender?.handle||"NBL member"));
    avatar.dataset.provider="pulse";avatar.setAttribute("aria-hidden","true");
    renderMemberAvatar(avatar,m.sender?.avatarUrl,initial(m.sender?.handle||"NBL member"));
    box.append(avatar,body);
   }else box.append(body);
   transcript.append(box);
  }
  compose.hidden=false;heading.textContent="@"+peerLabel;
  renderMemberAvatar(chatAvatar,peer?.peer?.avatarUrl,initial(peerLabel));
  if(detailProfile){
   detailProfile.hidden=false;
   renderMemberAvatar(detailAvatar,peer?.peer?.avatarUrl,initial(peerLabel));
   if(detailName)detailName.textContent="@"+peerLabel;
   if(detailHandle)detailHandle.textContent="NBL member";
  }
  paintSafety(peer||null);
  // Pulse threads have no reply window: say so in the bar above the thread.
  if(windowBar){windowBar.hidden=true;windowBar.textContent="";}
  // Mark the open conversation in the list so it tints in the network
  // color. The thread pane itself is shown by the click/open path, never
  // by a background poll re-read, so Back on a phone stays Back.
  for(const item of list.querySelectorAll(".pulse-ig-conversation"))item.setAttribute("aria-current",String(item.dataset.threadId===active));
  // Poll re-reads must not yank a resident reading history to the bottom.
  transcript.scrollTop=nearBottom?transcript.scrollHeight:prevScroll;
  say("");
 }
 async function loadThreads(){
  if(loading||panel.hidden)return;
  loading=true;
  try{
   const result=await service({action:"list_threads"});
   threads=(Array.isArray(result.threads)?result.threads:[]).filter(t=>t.thread_type==="direct");
   list.replaceChildren();
   if(!threads.length)list.append(node("p","social-meta","No conversations yet."));
   for(const t of threads){
    const label=t.contactNickname||t.peer?.handle||"NBL member";
    const button=node("button","btn small pulse-ig-conversation");
    button.type="button";
    button.dataset.threadId=String(t.id);
    const avatar=node("span","pulse-net-avatar",initial(label));
    avatar.dataset.provider="pulse";
    avatar.setAttribute("aria-hidden","true");
    renderMemberAvatar(avatar,t.peer?.avatarUrl,initial(label));
    const text=node("span","pulse-ig-conversation-text","@"+label);
    button.append(avatar,text);
    button.addEventListener("click",()=>{
     panel.classList.add("pulse-show-thread");
     void readThread(String(t.id)).catch(e=>say(e.message||"Unable to read NBL messages."));
    });
    list.append(button);
   }
   if(current&&threads.some(t=>t.id===current))await readThread(current);
   else if(!current)say("");
  }catch(e){say("NBL messages: "+String(e.message||"Unavailable").slice(0,120));}
  finally{loading=false;}
 }
 muteButton.addEventListener("click",async()=>{
  const active=current,actor=getActor(),thread=threads.find(t=>t.id===active);
  if(safetyBusy||!active||!thread||!actor)return;
  const wanted=!thread.muted;
  safetyBusy=true;paintSafety(thread);
  try{
   const result=await service({action:"mute",threadId:active,muted:wanted});
   if(result.muted!==wanted)throw Error("Mute change was not confirmed.");
   if(getActor()!==actor)return;
   thread.muted=wanted;
   if(current===active&&!panel.hidden)say(wanted?"Conversation muted.":"Conversation unmuted.");
  }catch(e){
   if(getActor()===actor&&current===active)say("Mute not changed: "+String(e.message||"Unavailable").slice(0,120));
  }finally{safetyBusy=false;paintSafety(threads.find(t=>t.id===current)||null);}
 });
 blockButton.addEventListener("click",async()=>{
  const active=current,actor=getActor(),thread=threads.find(t=>t.id===active);
  const handle=peerHandleOf(thread);
  if(safetyBusy||!active||!handle||!actor)return;
  const unblocking=blockedHandles.has(handle);
  if(!window.confirm(unblocking?"Unblock @"+handle+"? They will be able to message you again.":"Block @"+handle+"? They will not be able to message or call you."))return;
  safetyBusy=true;paintSafety(thread);
  try{
   const result=await service({action:unblocking?"unblock":"block",handle});
   if(result.blocked!==!unblocking)throw Error((unblocking?"Unblock":"Block")+" was not confirmed.");
   if(getActor()!==actor)return;
   if(unblocking)blockedHandles.delete(handle);else blockedHandles.add(handle);
   if(current===active&&!panel.hidden)say(unblocking?"@"+handle+" unblocked.":"@"+handle+" blocked. They cannot message or call you. Unblock here in Safety if this was a mistake.");
  }catch(e){
   if(getActor()===actor&&current===active)say((unblocking?"Unblock":"Block")+" not confirmed: "+String(e.message||"Unavailable").slice(0,120));
  }finally{safetyBusy=false;paintSafety(threads.find(t=>t.id===current)||null);}
 });
 async function open(handle=""){
  panel.hidden=false;
  panel.classList.remove("pulse-show-thread");
  panel.scrollIntoView({behavior:"smooth",block:"start"});
  if(handle){
   if(!/^@?[A-Za-z0-9_-]{2,64}$/.test(handle)){say("Enter a valid NBL username.");return;}
   try{
    const result=await service({action:"direct",handle:handle.replace(/^@/,"")});
    await loadThreads();
    await readThread(String(result.threadId));
    panel.classList.remove("pulse-new-message");
    panel.classList.add("pulse-show-thread");
   }catch(e){say("Cannot open this member: "+String(e.message||"Unavailable").slice(0,120));}
  }else await loadThreads();
 }
 openInbox=open;
 openMemberThread=async id=>{await open();await readThread(id);panel.classList.add("pulse-show-thread");};
 nav.addEventListener("click",()=>void open());
 panel.querySelector("#pulseMemberClose").addEventListener("click",()=>{panel.hidden=true;panel.classList.remove("pulse-show-thread");nav.focus();});
 back?.addEventListener("click",()=>{panel.classList.remove("pulse-show-thread");list.scrollIntoView({behavior:"smooth",block:"start"});});
 reload.addEventListener("click",()=>void loadThreads());
 panel.querySelector("#pulseMemberNewForm").addEventListener("submit",e=>{
  e.preventDefault();void open(newHandle.value.trim());
 });
 compose.addEventListener("submit",async e=>{
  e.preventDefault();
  const message=input.value.trim();
  if(sending||!current||!message)return;
  if(message.length>8000){say("Message too long: 8,000 characters max. Nothing was sent.");return;}
  sending=true;send.disabled=true;
  try{
   await service({action:"send",threadId:current,message});
   input.value="";await readThread(current);await loadThreads();
   say("");
  }catch(error){say("Message not sent: "+String(error.message||"Unavailable").slice(0,120));}
  finally{sending=false;send.disabled=false;}
 });
 // Enter sends; Shift+Enter keeps a newline in the multi-line composer.
 input.addEventListener("input",()=>{const n=input.value.length;if(hint)hint.textContent=n>7000?n.toLocaleString()+" / 8,000 characters":"";});
 input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();compose.requestSubmit();}});
 const timer=window.setInterval(()=>{
  if(!panel.isConnected){clearInterval(timer);return;}
  if(!panel.hidden&&document.visibilityState==="visible"&&!sending&&!loading)void loadThreads();
 },25000);
}
