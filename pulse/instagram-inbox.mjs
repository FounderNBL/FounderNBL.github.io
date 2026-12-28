// Owner-scoped Instagram Direct inbox (Founder + allowlisted business/reviewer) embedded in Pulse.
// The signed-in Pulse shell supplies authenticated Clerk requests. No tokens,
// DM bodies, private participant IDs or message content go into telemetry.
function el(tag,className,text){
 const out=document.createElement(tag);
 if(className)out.className=className;
 if(text!==undefined)out.textContent=String(text);
 return out;
}
function readableTime(value){
 const when=new Date(String(value||""));
 return Number.isNaN(when.getTime())?"":when.toLocaleString();
}
// Avatar initial from the real handle only: no photos are invented.
function initial(label){return (String(label||"").replace(/^@/,"").trim().charAt(0)||"?").toUpperCase();}
// Day divider label for a message timestamp: Today, Yesterday, or the date.
function dayLabel(value){
 const time=Date.parse(String(value||""));
 if(!Number.isFinite(time))return "";
 const day=new Date(time),now=new Date();
 const start=d=>new Date(d.getFullYear(),d.getMonth(),d.getDate()).getTime();
 const diff=Math.round((start(now)-start(day))/86400000);
 if(diff===0)return "Today";
 if(diff===1)return "Yesterday";
 return day.toLocaleDateString(undefined,{weekday:"short",month:"short",day:"numeric"});
}
export function errorText(error){
 const name=String(error?.message||"").slice(0,120);
 const messages={
  instagram_dm_permission_or_token_required:"Meta denied this request. If Standard Access is active, test with an accepted app-role account; do not reconnect a working inbox unless the token has expired.",
  instagram_dm_permission_missing:"Meta authorization completed, but the Login for Business configuration did not grant instagram_manage_messages. Add that permission to the existing Meta login configuration, then reconnect Instagram DMs in Pulse.",
  instagram_dm_page_access_required:"The saved Instagram grant must include access to the linked Facebook Page for your Instagram professional account. Check pages_manage_metadata, pages_show_list, and pages_messaging in the existing Meta login configuration, and approve the Page once.",
  instagram_dm_connection_required:"Connect your Instagram professional account, then refresh the inbox.",
  instagram_dm_oauth_expired:"The Instagram DM connection has expired. Press Connect Instagram to authorize it again.",
  instagram_dm_connection_unavailable:"The saved Instagram authorization could not be read. Press Connect Instagram again.",
  instagram_meta_secrets_not_configured:"Meta Instagram authorization is not configured for this app. Check the existing Meta app ID, login configuration and encryption secret.",
  official_instagram_not_accessible:"Pulse cannot verify the official @nbl_world Instagram account. Check the existing Meta business connection.",
  instagram_token_secret_missing:"The official Instagram API token is not configured.",
  instagram_dm_reply_window_closed:"Meta (provider) rejected the reply as outside its 24-hour window. This can happen even when Pulse sees a recent inbound.",
  instagram_dm_reply_window_closed_local:"Pulse stopped this reply locally: the last inbound from this person is outside the 24-hour window, so nothing was sent to Meta.",
  instagram_dm_token_identity_mismatch:"Pulse stopped this reply locally: the connected token does not match the linked Page/Instagram account, so nothing was sent.",
  conversation_not_owned:"This conversation does not belong to the connected Instagram account.",
  instagram_dm_meta_unavailable:"Instagram messaging is temporarily unavailable.",
  instagram_dm_routing_not_owner:"Meta reports that another app owns this conversation. Check Conversation Routing in Meta Business Suite.",
  instagram_dm_routing_owned:"Meta Conversation Routing assigns this thread to another app. Check the conversation owner in Meta Business Suite.",
  instagram_dm_rate_limited:"Instagram asked us to slow down. Try again later.",
  instagram_dm_send_unconfirmed:"Meta did not confirm the reply. Refresh before trying again."
 };
 const code=Number(error?.metaCode)||0,subcode=Number(error?.metaSubcode)||0;
 const source=["local","provider","provider_unconfirmed"].includes(error?.denialSource)?error.denialSource:"";
 const routeLabel=error?.route==="page"?"linked Page":error?.route==="instagram_login"?"Instagram Login":"";
 return (messages[name]||"Instagram: "+name.replace(/_/g," ")||"Instagram inbox unavailable.")+(code?" (Meta code "+code+(subcode?"/"+subcode:"")+")":"")+(typeof error?.metaTrace==="string"&&/^[A-Za-z0-9_-]{6,100}$/.test(error.metaTrace)?" · Trace: "+error.metaTrace:"")+(source?" · Denied by: "+source:"")+(routeLabel?" · Route: "+routeLabel:"");
}
let openInstagramThread=null;
export function showPulseInstagramThread(id){
 if(openInstagramThread&&/^[A-Za-z0-9_=-]{6,512}$/.test(String(id)))void openInstagramThread(String(id));
}
export function mountInstagramInbox(invoke){
 const panel=document.querySelector("#pulseInstagramInbox");
 const nav=document.querySelector("#pulseInstagramInboxNav");
 if(!panel||!nav||panel.dataset.mounted==="true")return;
 panel.dataset.mounted="true";
 nav.hidden=false;
 const status=panel.querySelector("#pulseIgStatus");
 const conversations=panel.querySelector("#pulseIgConversations");
 const thread=panel.querySelector("#pulseIgThread");
 const title=panel.querySelector("#pulseIgThreadTitle");
 const form=panel.querySelector("#pulseIgReplyForm");
 const field=panel.querySelector("#pulseIgReplyText");
 const submit=form.querySelector("button[type=submit]");
 const replyStatus=panel.querySelector("#pulseIgReplyStatus");
 const refresh=panel.querySelector("#pulseIgRefresh");
 const connect=panel.querySelector("#pulseIgConnect");
 const close=panel.querySelector("#pulseIgClose");
 const check=panel.querySelector("#pulseIgCheck");
 const checkStatus=panel.querySelector("#pulseIgCheckStatus");
 const back=panel.querySelector("#pulseIgBack");
 const chatAvatar=panel.querySelector("#pulseIgChatAvatar");
 const windowBar=panel.querySelector("#pulseIgWindowBar");
 const hint=panel.querySelector("#pulseIgComposerHint");
 const detailProfile=panel.querySelector("#pulseIgDetailProfile");
 const detailAvatar=panel.querySelector("#pulseIgDetailAvatar");
 const detailName=panel.querySelector("#pulseIgDetailName");
 const detailHandle=panel.querySelector("#pulseIgDetailHandle");
 const detailProfileLink=panel.querySelector("#pulseIgDetailProfileLink");
 let accountLabel="@your Instagram";let selected=null,loading=false,pending=false,lastReadAt=0,readGeneration=0,canReply=false;
 const connected=new URL(location.href).searchParams.get("instagram_connect");
 const say=s=>{status.textContent=s;if(hint)hint.textContent="";};
 const call=(path,payload)=>invoke("/inbox/"+path,payload);
 if(connected){
   say(connected==="instagram_authorization_received"?
    "Meta authorization received. Press Refresh inbox to verify messaging access.":
    connected==="instagram_dm_permission_missing"?
    "Meta connected, but instagram_manage_messages is missing from the existing Facebook Login for Business configuration. Add that permission in Meta, then reconnect Instagram DMs.":
    "Instagram connection not completed ("+String(connected).slice(0,60)+"). Check Meta authorization before retrying.");
 }
 check?.addEventListener("click",async()=>{
  if(loading||pending||check.disabled)return;
  check.disabled=true;
  checkStatus.textContent="Checking access…";
  try{
   const result=await call("check",{action:"check"});
   if(result.ready===true&&result.pageAccess==="verified"&&result.inboxRead==="verified"){
    accountLabel=result.account||accountLabel;checkStatus.textContent="Meta verified "+accountLabel+" inbox access. "+(result.hasAccessibleConversations?"At least one conversation is accessible.":"No conversations in the checked result.")+" No message sent. An eligible incoming message is still needed before replying.";
   }else{
    checkStatus.textContent="Instagram inbox NOT ready: "+errorText({message:result.reason||"instagram_dm_meta_unavailable"})+" No message sent.";
   }
  }catch(error){
   checkStatus.textContent="Instagram check failed: "+errorText(error)+" No message sent.";
  }finally{check.disabled=false;}
 });
 connect.addEventListener("click",async()=>{
   connect.disabled=true;
   say("Opening Meta authorization to connect your Instagram professional account…");
   try{
     const auth=await invoke("/begin",{});
     const url=new URL(auth.authorization_url);
     if(url.protocol!=="https:"||url.hostname!=="www.facebook.com"||!url.pathname.endsWith("/dialog/oauth"))
       throw Error("Invalid Meta authorization URL");
     location.assign(url.href);
   }catch(error){say(errorText(error));connect.disabled=false;}
 });
 function show(){
  panel.hidden=false;
  panel.classList.remove("pulse-show-thread");
  // Keep focus inside Pulse instead of navigating to another application.
  panel.scrollIntoView({behavior:"smooth",block:"start"});
  void loadList(false);
 }
 openInstagramThread=async id=>{
  panel.hidden=false;
  panel.scrollIntoView({behavior:"smooth",block:"start"});
  await loadList(false);
  await openThread(id);
  panel.classList.add("pulse-show-thread");
 };
 nav.addEventListener("click",show);
 close.addEventListener("click",()=>{panel.hidden=true;panel.classList.remove("pulse-show-thread");nav.focus();});
 back?.addEventListener("click",()=>{panel.classList.remove("pulse-show-thread");conversations.scrollIntoView({behavior:"smooth",block:"start"});});
 refresh.addEventListener("click",()=>{void loadList(false);});
 const disconnect=document.createElement("button");disconnect.type="button";disconnect.className="btn small";disconnect.textContent="Disconnect Instagram";
 connect.after(disconnect);
 disconnect.addEventListener("click",async()=>{if(!window.confirm("Disconnect "+accountLabel+" from Pulse? This removes the Pulse grant; revoke in Meta settings to fully withdraw access."))return;disconnect.disabled=true;try{await call("disconnect",{action:"disconnect"});say("Instagram disconnected from Pulse. Revoke in Meta settings to fully withdraw access.");conversations.replaceChildren();thread.replaceChildren();}catch(e){say(errorText(e));}finally{disconnect.disabled=false;}});
 function updateReply(allowed){
  canReply=allowed;
  form.hidden=!selected;
  submit.disabled=pending||!canReply;
  field.disabled=pending||!canReply;
  field.placeholder=canReply?"Reply to this Instagram DM":"Meta's 24-hour reply window is closed";
 }
 function renderMessages(data){
  selected=data.conversation_id;
  const participant=data.participant||{};
  const username=participant.username||"Instagram user";
  accountLabel=data.account||accountLabel;title.textContent="@"+username+" · "+accountLabel;title.title=title.textContent;
  if(chatAvatar)chatAvatar.textContent=initial(username);
  if(detailProfile){
   detailProfile.hidden=false;
   if(detailAvatar)detailAvatar.textContent=initial(username);
   if(detailName)detailName.textContent="@"+username;
   if(detailHandle)detailHandle.textContent="Instagram · "+accountLabel;
   if(detailProfileLink&&/^[A-Za-z0-9._]{1,80}$/.test(username))detailProfileLink.href="https://www.instagram.com/"+username+"/";
  }
  thread.replaceChildren();
  const messages=Array.isArray(data.messages)?data.messages:[];
  if(!messages.length)thread.append(el("p","social-meta","No messages available in this thread."));
  let lastDay="";
  for(const m of messages){
   const incoming=m.sender_id===participant.id;
   const day=dayLabel(m.created_at);
   if(day&&day!==lastDay){thread.append(el("div","pulse-day-divider",day));lastDay=day;}
   const line=el("article","pulse-ig-message"+(incoming?"":" pulse-ig-outgoing"));
   const body=el("div","pulse-ig-message-body");
   const who=el("strong",null,incoming?"@"+username:accountLabel);
   const stamp=el("small","social-meta",readableTime(m.created_at));
   body.append(who,stamp);
   if(m.text)body.append(el("p",null,m.text));
   else{
    // Non-text messages render as an attachment card instead of the bare
    // placeholder line. No type is claimed: the payload carries no title.
    const card=el("div","pulse-connect-attachment");
    card.append(el("b",null,"Attachment or unsupported message type"),el("span",null,"Open Instagram to view it."));
    body.append(card);
   }
   // Incoming bubbles carry the participant's real-handle initial.
   if(incoming){
    const avatar=el("span","pulse-net-avatar pulse-ig-message-avatar",initial(username));
    avatar.dataset.provider="instagram";avatar.setAttribute("aria-hidden","true");
    line.append(avatar,body);
   }else line.append(body);
   thread.append(line);
  }
  const flag=v=>v===true?"yes":v===false?"no":"unknown";
  const kind=["text","sticker","share","attachment","unknown","none"].includes(data.last_inbound_kind)?data.last_inbound_kind:"unknown";
  const routeLabel=data.route==="page"?"linked Page":data.route==="instagram_login"?"Instagram Login":"unknown";
  const ageLabel=Number.isFinite(data.last_inbound_age_ms)?" · Last inbound age: "+(data.last_inbound_age_ms/3600000).toFixed(1)+"h":"";
  thread.append(el("p","social-meta","Diagnostics · Route: "+routeLabel+" · App owns thread: "+flag(data.is_owner)+" · Last inbound: "+kind+ageLabel+" · Recipient identity matches: "+flag(data.recipient_identity_matches)+" · Token identity matches: "+flag(data.token_identity_matches)));
  // Mark the open conversation in the list so it tints in the network color.
  for(const item of conversations.querySelectorAll(".pulse-ig-conversation"))item.setAttribute("aria-current",String(item.dataset.threadId===selected));
  updateReply(data.reply_window_open===true&&data.is_owner!==false);
  // Attachment-only inbounds do not reliably open Meta's 24-hour window
  // (decisive test 2026-11-29: two attachment inbounds, reply refused
  // 10/2534022). Say so plainly when the window is closed on a non-text
  // last inbound; the gate itself stays timestamp-only in the backend.
  const rawKind=String(data.last_inbound_kind||"unknown");
  const kindLabel=rawKind==="sticker"?"a sticker":rawKind==="share"?"a shared post":rawKind.indexOf("attachment:")===0?"an attachment":"a message with no readable text";
  const windowNote=data.is_owner===false?"Meta reports another app owns this thread.":data.reply_window_open===true?
   "Reply available":
   rawKind!=="text"?
   "Reply unavailable: "+kindLabel+". Ask for a text message.":
   "Reply window closed.";
  say("");
  // The same window state drives the bar above the thread.
  if(windowBar){
   windowBar.hidden=false;
   windowBar.className="pulse-connect-window-bar"+(data.reply_window_open===true&&data.is_owner!==false?" ok":" closed");
   windowBar.textContent=windowNote;
  }
  lastReadAt=Date.now();
 }
 async function openThread(id,quiet=false){
  if(!/^[A-Za-z0-9_=-]{6,512}$/.test(id)||pending)return;
  const generation=++readGeneration;
  if(!quiet){updateReply(false);replyStatus.textContent="";}
  try{
   const result=await call("thread",{action:"thread",conversation_id:id});
   if(panel.hidden||generation!==readGeneration||pending)return;
   renderMessages(result);
  }catch(error){if(!quiet)say(errorText(error));}
 }
 async function loadList(quiet=false){
  if(loading||panel.hidden||pending)return;
  loading=true;
  if(!quiet)say("Loading "+accountLabel+" Instagram messages…");
  try{
   const result=await call("list",{action:"list"});
   if(panel.hidden)return;
   conversations.replaceChildren();
   accountLabel=result.account||accountLabel;const entries=Array.isArray(result.conversations)?result.conversations:[];
   if(!entries.length)conversations.append(el("p","social-meta","Meta returned no accessible Instagram conversations. Refresh after checking for incoming messages."));
   for(const item of entries){
    if(!/^[A-Za-z0-9_=-]{6,512}$/.test(String(item.id||"")))continue;
    const name=item.people?.[0]?.username||"Instagram conversation";
    const button=el("button","btn small pulse-ig-conversation");
    button.type="button";button.setAttribute("aria-label","Read Instagram messages from @"+name);
    button.dataset.threadId=String(item.id);
    const avatar=el("span","pulse-net-avatar",initial(name));
    avatar.dataset.provider="instagram";
    avatar.setAttribute("aria-hidden","true");
    const text=el("span","pulse-ig-conversation-text","@"+name);
    const time=el("small","social-meta",readableTime(item.updated_at));
    text.append(time);
    button.append(avatar,text);
    button.addEventListener("click",()=>{panel.classList.add("pulse-show-thread");void openThread(String(item.id));});
    conversations.append(button);
   }
   if(result.has_more)conversations.append(el("p","social-meta","Showing the 25 most recent conversations."));
   if(selected)await openThread(selected,true);
   if(!selected)say(entries.length?"":"No conversations yet.");
  }catch(error){say(errorText(error));}
  finally{loading=false;}
 }
 form.addEventListener("submit",async event=>{
  event.preventDefault();
  if(pending||!selected||!canReply)return;
  const message=field.value.trim();
  if(!message||new TextEncoder().encode(message).length>1000){replyStatus.textContent="Enter a message of up to 1,000 UTF-8 bytes.";return;}
  if(!window.confirm("Send this private reply from "+accountLabel+" on Instagram?"))return;
  pending=true;++readGeneration;updateReply(canReply);
  replyStatus.textContent="Sending reply to Instagram…";
  say("Sending reply to Instagram…");
  try{
   const id=selected;
   const out=await call("reply",{action:"reply",conversation_id:id,message,confirm:"send"});
   if(out.sent!==true)throw Error("instagram_dm_send_unconfirmed");
   field.value="";
   replyStatus.textContent="Instagram confirmed your reply was sent.";
   pending=false;updateReply(canReply);
   await openThread(id,true);
   say("Instagram confirmed your reply was sent.");
  }catch(error){const detail=errorText(error);replyStatus.textContent=detail;say(detail);}
  finally{pending=false;updateReply(canReply);}
 });
 // Enter sends; Shift+Enter keeps a newline in the multi-line composer.
 field.addEventListener("keydown",e=>{if(e.key==="Enter"&&!e.shiftKey){e.preventDefault();form.requestSubmit();}});
 // Poll only while the Founder has this inbox open and the tab is visible.
 // Never persist message content to storage, telemetry or NBL Messenger.
 const poll=window.setInterval(()=>{
  if(!panel.isConnected){window.clearInterval(poll);return;}
  if(!panel.hidden&&document.visibilityState==="visible"&&!loading&&!pending&&Date.now()-lastReadAt>20000)
   void loadList(true);
 },30000);
}
