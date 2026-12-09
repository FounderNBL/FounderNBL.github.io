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
export function mountMemberInbox(invoke,getActor=()=>null,startCall=null){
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
 const callControls=[...panel.querySelectorAll("[data-pulse-member-call]")];
 let current=null,readyCallThread=null,startingCall=false,threads=[],loading=false,sending=false,readVersion=0;
 const syncCallControls=()=>{
  for(const control of callControls)control.disabled=!(startCall&&readyCallThread&&getActor())||startingCall;
 };
 async function placeCall(mode){
  const actor=getActor(),threadId=readyCallThread;
  if(!actor||!threadId||threadId!==current||panel.hidden||startingCall||!startCall)return;
  startingCall=true;syncCallControls();
  try{
   const result=await startCall({action:"start",threadId,mode});
   if(actor!==getActor()||threadId!==current||panel.hidden)return;
   const url=new URL(result.joinUrl,location.origin);
   if(url.origin!=="https://newbeansland.org"||url.pathname!=="/messenger/call.html"||
     !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(result.callId||"")||
     url.searchParams.get("call")!==result.callId)throw Error("Call link not confirmed.");
   url.searchParams.set("outgoing","1");
   if(mode==="audio")url.searchParams.set("mode","audio");
   location.assign(url.href);
  }catch(e){
   if(actor===getActor()&&threadId===current)say(String(e.message||"Could not place call.").slice(0,120));
  }finally{startingCall=false;syncCallControls();}
 }
 for(const control of callControls)control.addEventListener("click",()=>{void placeCall(control.dataset.pulseMemberCall);});
 const deleting=new Set(),removed=new Set();
 const say=text=>{status.textContent=String(text);if(hint)hint.textContent="";};
 const service=body=>invoke(body);
 async function readThread(id){
  if(!/^[0-9a-f-]{36}$/i.test(id))return;
  if(current!==id){readyCallThread=null;syncCallControls();}
  const active=current=id,actor=getActor(),version=++readVersion;
  const data=await service({action:"list_messages",threadId:id,limit:100});
  if(current!==active||panel.hidden||getActor()!==actor||version!==readVersion)return;
  transcript.replaceChildren();
  if(!Array.isArray(data.messages)||!data.messages.length)transcript.append(node("p","social-meta","No messages yet."));
  // The open thread's peer, from the loaded thread list, drives the chat
  // header name/avatar and the details-rail profile. No handle is invented.
  const peer=threads.find(t=>t.id===active);
  readyCallThread=peer?.thread_type==="direct"?active:null;
  syncCallControls();
  const peerLabel=peer?(peer.contactNickname||peer.peer?.handle||"NBL member"):"NBL member";
  let lastDay="";
  for(const m of data.messages||[]){
   const label=m.sender?.handle?"@"+m.sender.handle:"NBL member";
   const outgoing=Boolean(actor&&m.sender?.userId===actor);
   const day=dayLabel(m.createdAt);
   if(day&&day!==lastDay){transcript.append(node("div","pulse-day-divider",day));lastDay=day;}
   // The signed-in resident's own messages are the outgoing bubbles, so
   // they take the panel's network color (Pulse orange here).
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
   // Incoming bubbles carry the sender's real-handle initial.
   if(!outgoing){
    const avatar=node("span","pulse-net-avatar pulse-ig-message-avatar",initial(m.sender?.handle||"NBL member"));
    avatar.dataset.provider="pulse";avatar.setAttribute("aria-hidden","true");
    box.append(avatar,body);
   }else box.append(body);
   transcript.append(box);
  }
  compose.hidden=false;heading.textContent="@"+peerLabel;
  if(chatAvatar)chatAvatar.textContent=initial(peerLabel);
  if(detailProfile){
   detailProfile.hidden=false;
   if(detailAvatar)detailAvatar.textContent=initial(peerLabel);
   if(detailName)detailName.textContent="@"+peerLabel;
   if(detailHandle)detailHandle.textContent="NBL member";
  }
  // Pulse threads have no reply window: say so in the bar above the thread.
  if(windowBar){windowBar.hidden=true;windowBar.textContent="";}
  // Mark the open conversation in the list so it tints in the network
  // color. The thread pane itself is shown by the click/open path, never
  // by a background poll re-read, so Back on a phone stays Back.
  for(const item of list.querySelectorAll(".pulse-ig-conversation"))item.setAttribute("aria-current",String(item.dataset.threadId===active));
  transcript.scrollTop=transcript.scrollHeight;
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
    const text=node("span","pulse-ig-conversation-text","@"+label);
    button.append(avatar,text);
    button.addEventListener("click",()=>{
     panel.classList.add("pulse-show-thread");
     void readThread(String(t.id)).catch(e=>say(e.message||"Unable to read NBL messages."));
    });
    list.append(button);
   }
   if(current&&threads.some(t=>t.id===current))await readThread(current);
   else{readyCallThread=null;syncCallControls();if(!current)say("");}
  }catch(e){say("NBL messages: "+String(e.message||"Unavailable").slice(0,120));}
  finally{loading=false;}
 }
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
  sending=true;send.disabled=true;
  try{
   await service({action:"send",threadId:current,message:message.slice(0,8000)});
   input.value="";await readThread(current);await loadThreads();
   say("");
  }catch(error){say("Message not sent: "+String(error.message||"Unavailable").slice(0,120));}
  finally{sending=false;send.disabled=false;}
 });
 // Enter sends; Shift+Enter keeps a newline in the multi-line composer.
 input.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();compose.requestSubmit();}});
 const timer=window.setInterval(()=>{
  if(!panel.isConnected){clearInterval(timer);return;}
  if(!panel.hidden&&document.visibilityState==="visible"&&!sending&&!loading)void loadThreads();
 },25000);
}
