// NBL Pulse live text feeds on the existing .org website.
// Clerk-bound accounts, Stream user feeds and moderation review; media/Go Live remain separately disabled.
// Existing Supabase human DMs remain unchanged; Beans AI and V12 are out of scope.
import { FeedsClient } from "https://esm.sh/@stream-io/feeds-client@2.9.0?bundle";
import {parsePublicVideo,resolvePublicVideo,mountPublicVideo} from "./social-video-connect.mjs?v=20261120-threads-share-resolve";
import {createNewBeatTracker,pulseHandle} from "./pulse-new-beat.mjs";
import {validSavedMarks,filterSavedMarks,savedSearchStatus} from "./pulse-saved-search.mjs";
import {createHiddenOnReport} from "./pulse-hide-on-report.mjs";
import {recentHomeBeats} from "./pulse-home-recent.mjs";
import {ownPost,mediaCaption,displayedCaption,mutateOwnPost} from "./pulse-post-controls.mjs?v=20261120-own-post";
import {initMetaCommunity,founderFacebookShareButton} from "../pulse/meta-community.mjs?v=20261216-fb-media";
import {mountInstagramInbox} from "../pulse/instagram-inbox.mjs?v=20261228-reviewer-connect";
import {mountMemberInbox,showPulseMemberInbox} from "../pulse/member-inbox.mjs?v=20261205-exact-blue-v1";
import {mountUnifiedInbox} from "../pulse/unified-inbox.mjs?v=20261220-inbox-parity";

const STREAM_BRIDGE="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-stream";
const SOCIAL_API="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-social";
const INSTAGRAM_API="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-instagram-connect";
const META_COMMUNITY_API="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-meta-community";
const CLERK_PUBLISHABLE_KEY="pk_live_Y2xlcmsubmV3YmVhbnNsYW5kLm9yZyQ";
const ACCOUNT_PORTAL="https://accounts.newbeansland.org";
// Public deep links contain only a provider activity ID, never message bodies or account credentials.
// The NBL server/provider still decides which activity the signed-in viewer may read.
const PUBLIC_SOCIAL_URL="https://newbeansland.org/messenger/social-v1.html";
const linkedPostId=new URL(location.href).searchParams.get("post");
const LABELS={foryou:"For You",timeline:"Following",user:"My Beats",notification:"Notifications",friends:"Friends"};
const MAX_PHOTO_BYTES=8*1024*1024,MAX_VIDEO_BYTES=40*1024*1024,MAX_PHOTOS=4;
const IMAGE_TYPES=new Set(["image/jpeg","image/png","image/webp"]);
const VIDEO_TYPES=new Set(["video/mp4","video/webm"]);
const avatarCache=new Map();
let commentsAreaSequence=0;
const newBeatTracker=createNewBeatTracker();
// Optional Pulse-only statistics event. Google reporting is a separate,
// consent-first module; no personally identifying payloads cross this boundary.
function announcePulseMetric(name){
  if(location.pathname==="/pulse/"||location.pathname==="/pulse")
    document.dispatchEvent(new CustomEvent("nbl:pulse:interaction",{detail:{name}}));
}
function youtubeVideoId(raw){
  if(!raw||typeof raw!=="string")return null;
  try{
    const u=new URL(raw);
    if(u.protocol!=="https:")return null;
    const host=u.hostname.toLowerCase();
    let id=null;
    if(host==="youtu.be")id=u.pathname.slice(1);
    else if(["youtube.com","www.youtube.com","m.youtube.com"].includes(host)){
      id=u.pathname==="/watch"?u.searchParams.get("v"): /^\/(?:shorts|live|embed)\//.test(u.pathname)?u.pathname.split("/")[2]:null;
    }
    return typeof id==="string"&&/^[A-Za-z0-9_-]{11}$/.test(id)?id:null;
  }catch{return null;}
}
async function authorProfile(userId){
  if(userId===state.user?.id)return {handle:state.me?.handle,avatarUrl:state.me?.avatarUrl,verified:state.me?.role==="founder"};
  if(userId!=="nbl:shia"&&!/^user_[A-Za-z0-9_-]+$/.test(userId))return null;
  if(!avatarCache.has(userId))avatarCache.set(userId,secured(SOCIAL_API,{action:"social_profile",userId}).then(x=>x.profile||null).catch(()=>null));
  return avatarCache.get(userId);
}
function hydrateAuthorName(userId,label,avatar){
 if(userId!=="nbl:shia"&&!/^user_[A-Za-z0-9_-]+$/.test(userId))return;
 const viewer=state.clerk?.user?.id;
 void authorProfile(userId).then(profile=>{
   if(state.clerk?.user?.id!==viewer||!label.isConnected)return;
   // Use the NBL account's server-confirmed public handle, never a stale
   // Stream display name, contact nickname, or private external account.
   const name=pulseHandle(profile);
   if(!name)return;
   label.textContent=name;
   if(avatar)avatar.alt=name+" profile picture";
   // Verified badge: only where the server-confirmed profile says verified.
   if(profile?.verified&&!label.querySelector(".pulse-verified-badge")){
     const badge=document.createElement("span");
     badge.className="pulse-verified-badge";
     badge.title=profile?.verifiedKind==="paid"?"Verified paid NBL account":"Verified official NBL account";
     badge.setAttribute("aria-label","Verified NBL account");
     const svg=document.createElementNS("http://www.w3.org/2000/svg","svg");
     for(const [key,value] of Object.entries({viewBox:"0 0 24 24",width:"14",height:"14","aria-hidden":"true"}))svg.setAttribute(key,value);
     for(const [d,fill] of [["M12 1.8 14.6 4l3.2-.3 1 3.1 2.9 1.5-1.2 3 1.2 3-2.9 1.5-1 3.1-3.2-.3L12 22.2 9.4 20l-3.2.3-1-3.1-2.9-1.5 1.2-3-1.2-3 2.9-1.5 1-3.1 3.2.3z","#d4a017"],["m10.6 15.6-3-3 1.2-1.2 1.8 1.8 3.6-3.6 1.2 1.2z","white"]]){const path=document.createElementNS("http://www.w3.org/2000/svg","path");path.setAttribute("d",d);path.setAttribute("fill",fill);svg.append(path)}
     badge.append(svg);
     label.append(badge);
   }
 });
}
function hydrateAvatar(userId,img){
  const owner=state.clerk?.user?.id;
  void authorProfile(userId).then(profile=>{
    if(state.clerk?.user?.id!==owner||!img.isConnected)return;
    const src=trustedAvatarLink(profile?.avatarUrl);
    if(src)img.src=src;
  });
}
function selectedMedia(){
  const files=Array.from(document.querySelector("#postMedia")?.files||[]);
  if(!files.length)return [];
  const images=files.filter(f=>IMAGE_TYPES.has(f.type));
  if(images.length===files.length&&files.length<=MAX_PHOTOS&&images.every(f=>f.size>0&&f.size<=MAX_PHOTO_BYTES))return files;
  // Member-controlled uploads use the existing Stream media service.
  const videos=files.filter(f=>VIDEO_TYPES.has(f.type));
  if(videos.length===1&&files.length===1&&videos[0].size>0&&videos[0].size<=MAX_VIDEO_BYTES)return files;
  throw new Error("Choose up to four JPEG/PNG/WebP photos (8 MB each), or one MP4/WebM video (40 MB).");
}
function trustedMediaLink(raw){
  try{
    const url=new URL(String(raw||""));
    return url.protocol==="https:"&&url.hostname.endsWith(".stream-io-cdn.com")?url.href:null;
  }catch{return null;}
}
// Profile pictures additionally trust NBL's own site assets (the resident
// artist's locked-face avatar is served from newbeansland.org). Post media
// stays Stream-CDN-only via trustedMediaLink above.
function trustedAvatarLink(raw){
  const media=trustedMediaLink(raw);
  if(media)return media;
  try{
    const url=new URL(String(raw||""));
    return url.protocol==="https:"&&(url.hostname==="newbeansland.org"||url.hostname==="www.newbeansland.org")&&!url.username&&!url.password?url.href:null;
  }catch{return null;}
}
const pulseInitialQuery=new URL(location.href).searchParams;
// Pulse deep links now open the native inbox instead of forcing Messenger.
const state={clerk:null,client:null,user:null,me:null,selected:"foryou",feed:null,unsubscribe:null,busy:false,timeline:null};
let initialNBLUserId=null,accountChanged=false;
const friendDirectory={owner:null,ready:false,byHandle:new Map(),inFlight:new Set(),sequence:0};
const deletedPostIds=new Set(),postMutations=new Set();
// Hide-on-report (Desk #170): owner-scoped IDs, hydrated from and persisted
// to the private nbl-social hide preference (Pulse #147); cleared on
// account/session change. Unavailable persistence = honestly session-only.
const hiddenOnReport=createHiddenOnReport();
// Per-feed in-memory cache of the last rendered rows (Assignment 001 GAP 1):
// switching back to a feed re-renders its cached rows instantly, then
// refreshes in the background, so a visited feed never flashes "Loading…".
const feedCache=new Map(),cardStates=new WeakMap();
let feedEpoch=0,savedEpoch=0,savedSearchWired=false;
// Account-scoped snapshot of the loaded Saved Beats page (20 most recent).
// Search filters this snapshot locally; typing never calls the provider.
const savedSnapshot={owner:null,entries:[]};
function clearSavedSnapshot(){savedSnapshot.owner=null;savedSnapshot.entries=[];savedSnapshot.marks=[];const search=$("#pulseSavedSearch");if(search)search.value="";$("#pulseSavedList")?.replaceChildren();}
// Only counters and the member's own reaction/bookmark state can refresh
// without rebuilding handlers. Media, caption, visibility, moderation,
// author and capabilities changes must rebuild the card.
function cardContentKey(activity){
  const {comment_count,own_reactions,reaction_groups,own_bookmarks,bookmark_count,...content}=activity;
  return JSON.stringify(content);
}
function publicCacheable(rows){return rows.every(row=>isShareablePost(row)&&!row.deleted_at&&!row.hidden&&!['remove','shadow','shadow_block','bounce'].includes(String(row.moderation?.action||'').toLowerCase()));}
function assertCurrentAccount(userId){
  if(accountChanged||!userId||state.clerk?.user?.id!==userId||!state.clerk?.isSignedIn||!state.clerk?.session)
    throw new Error("Your NBL account changed. Reload Social to continue securely.");
}
// A Clerk account switch must retire feeds and hide private notifications
// immediately. Stream never supplies or replaces NBL Messenger identity.
function handleNBLAccountChange(){
  const now=state.clerk?.isSignedIn&&state.clerk?.session?state.clerk?.user?.id:null;
  if(now===initialNBLUserId||accountChanged)return;
  accountChanged=true;
  state.unsubscribe?.();state.unsubscribe=null;
  void Promise.resolve(state.client?.disconnectUser?.()).catch(()=>{});
  state.client=null;state.feed=null;state.user=null;state.me=null;avatarCache.clear();hiddenOnReport.clear();deletedPostIds.clear();postMutations.clear();feedCache.clear();feedEpoch++;savedEpoch++;clearSavedSnapshot();
  friendDirectory.owner=null;friendDirectory.ready=false;friendDirectory.byHandle.clear();friendDirectory.inFlight.clear();friendDirectory.sequence++;
  $("#socialApp").hidden=true;$("#identity").hidden=true;$("#guest").hidden=true;
  status("Your NBL account changed. Refreshing to protect your feeds.");
  location.reload();
}
const $=s=>document.querySelector(s);
function element(tag,className,text){
  const el=document.createElement(tag);
  if(className)el.className=className;
  if(text!==undefined)el.textContent=String(text);
  return el;
}
function status(text){const node=$("#socialStatus");if(!node)return;if(!node.hasAttribute("role"))node.setAttribute("role","status");if(!node.hasAttribute("aria-live"))node.setAttribute("aria-live","polite");node.textContent=String(text);}
function focusStatus(){const node=$("#socialStatus");if(!node)return;if(!node.hasAttribute("tabindex"))node.setAttribute("tabindex","-1");node.focus({preventScroll:true});}
function isValidPostId(id){return typeof id==="string"&&/^[A-Za-z0-9._:-]{1,160}$/.test(id);}
function isShareablePost(activity){
  return activity?.type==="post"&&activity.visibility==="public"&&isValidPostId(activity.id);
}
function nblPostLink(id){
  const dest=new URL(PUBLIC_SOCIAL_URL);
  if(location.pathname.startsWith("/pulse"))dest.pathname="/pulse/";
  dest.searchParams.set("post",id);
  return dest.href;
}
// Facebook does not execute Pulse JavaScript. Its crawler needs the server-rendered
// per-post Open Graph image rather than the static /pulse/ landing-page metadata.
// The first-party share route uses backend-verified Stream metadata and only exposes
// photos/captions belonging to explicitly public, non-moderated posts.
async function announceNewBeat(activity,viewerId){
  const notice=$("#pulseNewBeatNotice");
  if(!notice||!activity?.id||!state.client)return;
  const authorId=String(activity.user?.id||activity.user_id||"");
  if(!/^user_[A-Za-z0-9_-]+$/.test(authorId)||authorId===viewerId)return;
  // Only the protected NBL profile provides the actual Pulse handle.
  let profile;
  try{profile=await authorProfile(authorId);}catch{return;}
  if(accountChanged||state.user?.id!==viewerId||state.clerk?.user?.id!==viewerId)return;
  const handle=pulseHandle(profile);
  if(!handle)return;
  const text=notice.querySelector("#pulseNewBeatText");
  const link=notice.querySelector("#pulseNewBeatView");
  if(!text||!link)return;
  text.textContent=handle+" just posted to Pulse.";
  link.href=nblPostLink(activity.id);
  notice.hidden=false;
}
function facebookShareLink(id){
  const shareURL="https://newbeansland.org/pulse/share?post="+encodeURIComponent(id);
  return "https://www.facebook.com/sharer/sharer.php?u="+encodeURIComponent(shareURL);
}
// Copy a link to the clipboard, with a textarea fallback for browsers
// without the async Clipboard API. Returns true only when the copy ran.
async function copyTextToClipboard(text){
  try{
    if(navigator.clipboard?.writeText){await navigator.clipboard.writeText(text);return true;}
  }catch{}
  try{
    const area=document.createElement("textarea");
    area.value=text;area.setAttribute("readonly","");
    area.style.position="fixed";area.style.opacity="0";
    document.body.append(area);area.select();
    const ok=document.execCommand("copy");area.remove();
    return ok===true;
  }catch{return false;}
}
function safeError(error){return String(error?.message||"Unable to connect to NBL Social right now.").slice(0,220);}
function signInURL(){
  const dest=new URL(location.href);
  dest.hash="";
  return ACCOUNT_PORTAL+"/sign-in?redirect_url="+encodeURIComponent(dest.href);
}
function clerkDomain(){
  const value=(CLERK_PUBLISHABLE_KEY.split("_")[2]||"").replace(/-/g,"+").replace(/_/g,"/");
  return atob(value.padEnd(Math.ceil(value.length/4)*4,"=")).replace(/\$/,"");
}
async function clerk(){
  if(state.clerk)return state.clerk;
  if(!window.Clerk){
    await new Promise((resolve,reject)=>{
      const s=document.createElement("script");
      s.src="https://"+clerkDomain()+"/npm/@clerk/clerk-js@6/dist/clerk.browser.js";
      s.crossOrigin="anonymous";
      s.setAttribute("data-clerk-publishable-key",CLERK_PUBLISHABLE_KEY);
      s.onload=resolve;
      s.onerror=()=>reject(new Error("NBL account service could not load."));
      document.head.append(s);
    });
  }
  if(!window.Clerk)throw new Error("NBL account is unavailable.");
  await window.Clerk.load();
  state.clerk=window.Clerk;
  return state.clerk;
}
async function authToken(){
  const c=await clerk();
  if(!c.isSignedIn||!c.session)throw new Error("Please sign in to your NBL account.");
  const jwt=await c.session.getToken();
  if(!jwt)throw new Error("NBL session expired. Sign in again.");
  return jwt;
}
async function secured(url,body){
  const userId=state.clerk?.user?.id;
  const token=await authToken();
  assertCurrentAccount(userId);
  const response=await fetch(url,{
    method:"POST",headers:{"authorization":"Bearer "+token,"content-type":"application/json"},
    body:JSON.stringify(body),cache:"no-store"
  });
  const data=await response.json().catch(()=>({}));
  assertCurrentAccount(userId);
  if(!response.ok||data.ok!==true){const error=new Error(data.message||data.reason||"NBL service unavailable");error.metaTrace=typeof data.meta_trace_id==="string"?data.meta_trace_id:"";error.metaCode=Number(data.meta_error_code)||0;error.metaSubcode=Number(data.meta_error_subcode)||0;error.denialSource=["local","provider","provider_unconfirmed"].includes(data.denial_source)?data.denial_source:"";error.route=["page","instagram_login"].includes(data.route)?data.route:"";throw error;}
  return data;
}
async function session(){
  const actorId=state.clerk?.user?.id;
  assertCurrentAccount(actorId);
  const identity=await secured(SOCIAL_API,{action:"me"});
  const api=await secured(STREAM_BRIDGE,{action:"session"});
  // Only the server chooses the Stream user ID and official Founder status.
  assertCurrentAccount(actorId);
  if(api.user?.id!==actorId)throw new Error("Social identity mismatch.");
  if(!api.user?.id||!api.key||!api.token)throw new Error("Stream identity was not verified.");
  state.user=api.user;hiddenOnReport.bind(api.user.id);
  // Complete durable hide set before any feed/Saved/comment render; a
  // failed/incomplete list never blocks sign-in and is never claimed whole.
  try{await hiddenOnReport.hydrate({forOwner:api.user.id,fetchPage:(cursor,limit)=>
    secured(SOCIAL_API,{action:"list_report_hides",cursor,limit})});}
  catch{/* session-only until the paired backend is reachable */}
  assertCurrentAccount(actorId);
  state.me=identity.me;
  $("#identityAvatar").src=trustedAvatarLink(identity.me?.avatarUrl)||"/NBL%20Pulse_Icon.png";
  document.querySelector("#composerAvatar")?.setAttribute("src",trustedAvatarLink(identity.me?.avatarUrl)||"/NBL%20Pulse_Icon.png");
  const composerHandle=document.querySelector("#composerHandle");
  if(composerHandle)composerHandle.textContent=identity.me?.handle?"@"+identity.me.handle:"Your NBL account";
  const handle=String(identity.me?.handle||"").replace(/^@/,"");
  $("#identityHandle").textContent=handle?"@"+handle:"Signed in to New Beansland";
  const client=new FeedsClient(api.key,{timeout:6500});
  await client.connectUser({id:api.user.id,name:api.user.name||"NBL member"},api.token);
  try{assertCurrentAccount(actorId);}catch(error){await Promise.resolve(client.disconnectUser?.()).catch(()=>{});throw error;}
  state.client=client;
  state.timeline=client.feed("timeline",api.user.id);
}
function commentForm(activity,feedback){
  const form=element("form","social-comment-form");
  const id="comment-"+String(activity.id).replace(/[^a-zA-Z0-9_-]/g,"").slice(0,90)+"-"+(++commentsAreaSequence);
  const label=element("label",null,"Comment (max 600 characters)");label.htmlFor=id;
  const input=element("textarea");input.id=id;input.required=true;input.maxLength=600;input.rows=2;
  const submit=element("button","btn small","Publish comment");submit.type="submit";
  form.append(label,input,submit);
  form.addEventListener("submit",async e=>{
    e.preventDefault();
    if(!input.value.trim()||state.busy)return;
    state.busy=true;submit.disabled=true;
    try{
      await state.client.addComment({object_type:"activity",object_id:activity.id,comment:input.value.trim()});
      announcePulseMetric("pulse_comment_published");
      input.value="";feedback.textContent="Comment published.";
      await loadComments(activity,form.parentElement.querySelector(".social-comments"));
    }catch(error){feedback.textContent=safeError(error);}
    finally{state.busy=false;submit.disabled=false;}
  });
  return form;
}
async function loadComments(activity,area){
  area.replaceChildren(element("p","social-meta","Loading comments…"));
  try{
    const result=await state.client.getComments({object_type:"activity",object_id:activity.id,limit:15,sort:"last"});
    const comments=hiddenOnReport.visibleRows(state.user?.id,"comment",result.comments||[]);
    area.replaceChildren();
    if(!comments.length){area.append(element("p","social-meta","No comments yet."));return;}
    for(const c of comments){
      const line=element("div","social-comment");if(c.id)line.dataset.pulseCommentId=c.id;
      const commenterId=String(c.user?.id||"");
      const who=element("strong",null,/^user_[A-Za-z0-9_-]+$/.test(commenterId)?"NBL member":c.user?.name||"NBL member");
      const words=element("p",null,c.comment||"");
      line.append(who,words);
    if(c.id&&c.user?.id!==state.user?.id){
      const report=element("button","btn small","Report comment");
      report.type="button";
      report.addEventListener("click",async()=>{
        report.disabled=true;
        const actor=state.user?.id,client=state.client;
        try{
          assertCurrentAccount(actor);
          const outcome=await hiddenOnReport.reportAndHide({forOwner:actor,kind:"comment",id:c.id,report:async()=>{
            await client.moderation.flag({entity_type:"stream:feeds:v3:comment",entity_id:c.id,reason:"member_safety_review"});
            assertCurrentAccount(actor);
          },persist:async()=>{assertCurrentAccount(actor);
            return secured(SOCIAL_API,{action:"hide_reported_content",kind:"comment",id:c.id});}});
          const active=document.activeElement;
          const copies=[...document.querySelectorAll("[data-pulse-comment-id]")]
            .filter(node=>node.dataset.pulseCommentId===c.id);
          const hadFocus=copies.some(node=>node.contains(active));
          copies.forEach(node=>node.remove());
          if(hadFocus||(active&&!active.isConnected))focusStatus();
          status(outcome.persisted
            ?"Comment reported and hidden for you. No one else is affected."
            :"Comment reported and hidden for you this session; the hide could not be saved. No one else is affected.");
        }catch(error){if(!accountChanged)status("Report failed: "+safeError(error));}
        finally{report.disabled=false;}
      });
      line.append(report);
    }
    area.append(line);
    hydrateAuthorName(commenterId,who);
    }
  }catch(error){area.replaceChildren(element("p","social-feedback",safeError(error)));}
}
function renderActivity(activity){
  const card=element("article","social-card");
  if(isValidPostId(activity.id))card.dataset.pulsePostId=activity.id;
  const authorId=String(activity.user?.id||activity.user_id||"");
  const signedActor=Boolean(/^user_[a-zA-Z0-9_-]+$/.test(authorId));
  // Public author identity must come from the verified NBL profile, not
  // Stream's cached/display name (which may be a generated member ID).
  const authorLabel=signedActor?"NBL member":activity.user?.name||"NBL member";
  const head=element("div","social-author-row");
  const avatar=element("img","social-avatar");avatar.src="/NBL%20Pulse_Icon.png";avatar.alt=authorLabel+" profile picture";avatar.loading="lazy";
  avatar.addEventListener("error",()=>{if(!avatar.src.endsWith("/NBL%20Pulse_Icon.png"))avatar.src="/NBL%20Pulse_Icon.png";},{once:true});
  const authorName=element("div","social-author",authorLabel);
  head.append(avatar,authorName);
  const time=element("div","social-time",activity.created_at?new Date(activity.created_at).toLocaleString():"");
  const text=element("p","social-body",displayedCaption(activity));
  const meta=element("div","social-meta",Number(activity.comment_count||0)+" comments");
  const actions=element("div","social-actions");
  const feedback=element("p","social-feedback","");
  feedback.setAttribute("role","status");feedback.setAttribute("aria-live","polite");
  if(ownPost(activity,state.user?.id)){
    const menu=element("details","pulse-post-menu");
    const summary=element("summary",null,"⋯");
    summary.setAttribute("aria-label","Manage your post");
    summary.title="Edit or delete your post";
    const choices=element("div","pulse-post-menu-options");
    const edit=element("button",null,"Edit Post"),remove=element("button","pulse-post-delete","Delete Post");
    edit.type=remove.type="button";
    const notice=element("p","social-feedback","");
    notice.setAttribute("role","status");
    choices.append(edit,remove,notice);menu.append(summary,choices);head.append(menu);
    const actor=state.user.id,client=state.client;
    const operate=async(action,caption)=>{
      if(postMutations.has(activity.id))return;
      postMutations.add(activity.id);edit.disabled=remove.disabled=true;
      notice.textContent=action==="delete"?"Deleting…":"Saving…";
      try{
        await mutateOwnPost({client,activity,actor,assertAccount:assertCurrentAccount,action,caption});
        if(action==="delete"){
          deletedPostIds.add(activity.id);
          document.querySelectorAll("[data-pulse-post-id]").forEach(node=>{
            if(node.dataset.pulsePostId===activity.id)node.remove();
          });
        }
        menu.open=false;
        // Refresh the actual provider state, including a shared-post deep link.
        await loadFeed().catch(()=>{});
        if(linkedPostId===activity.id)await loadLinkedPost().catch(()=>{});
        if(!accountChanged)status(action==="delete"?"Post deleted from Pulse. Facebook and Instagram copies were not changed.":"Post updated.");
      }catch(error){
        if(!accountChanged){notice.textContent=safeError(error);status("Post not "+(action==="delete"?"deleted":"updated")+": "+safeError(error));}
      }finally{postMutations.delete(activity.id);edit.disabled=remove.disabled=false;}
    };
    edit.addEventListener("click",()=>{
      const caption=window.prompt("Edit your Pulse post caption (photo/video stays attached):",displayedCaption(activity));
      if(caption!==null)void operate("edit",caption);
    });
    remove.addEventListener("click",()=>{
      if(window.confirm("Permanently delete this post from Pulse and its feeds? Copies on Facebook or Instagram are not changed."))
        void operate("delete");
    });
  }
  let liked=Boolean((activity.own_reactions||[]).some(reaction=>reaction.type==="like"));
  let likeCount=Number(activity.reaction_groups?.like?.count||0);
  const like=element("button",null,"");like.type="button";
  const paintLike=()=>{like.textContent=(liked?"♥ Liked":"♡ Like")+" ("+Math.max(0,likeCount)+")";like.setAttribute("aria-pressed",String(liked));};
  paintLike();
  // One toggle shared by the Like button and double-tap on the media.
  const toggleLike=async()=>{
    if(like.disabled)return;
    like.disabled=true;
    const actor=state.user?.id;
    try{
      assertCurrentAccount(actor);
      if(liked)await state.client.deleteActivityReaction({activity_id:activity.id,type:"like"});
      else await state.client.addActivityReaction({activity_id:activity.id,type:"like",enforce_unique:true});
      assertCurrentAccount(actor);
      liked=!liked;likeCount+=liked?1:-1;paintLike();
      announcePulseMetric(liked?"pulse_like_added":"pulse_like_removed");
      feedback.textContent=liked?"You liked this post.":"Like removed.";
    }catch(e){feedback.textContent=safeError(e);}
    finally{like.disabled=false;}
  };
  like.addEventListener("click",()=>{void toggleLike();});
  // Save / bookmark (Assignment 001 GAP 3): real Stream Bookmarks.
  // Saved state comes from the activity's own_bookmarks; the toggle calls
  // addBookmark / deleteBookmark and never reports success it did not get.
  let saved=Boolean((activity.own_bookmarks||[]).length);
  const save=element("button","pulse-save-btn","");save.type="button";
  const paintSave=()=>{save.textContent=saved?"★ Saved":"☆ Save";save.setAttribute("aria-pressed",String(saved));};
  paintSave();
  save.addEventListener("click",async()=>{
    if(save.disabled)return;
    save.disabled=true;
    const actor=state.user?.id;
    try{
      assertCurrentAccount(actor);
      if(saved)await state.client.deleteBookmark({activity_id:activity.id});
      else await state.client.addBookmark({activity_id:activity.id});
      assertCurrentAccount(actor);
      saved=!saved;paintSave();
      announcePulseMetric(saved?"pulse_save_added":"pulse_save_removed");
      feedback.textContent=saved?"Beat saved. Find it under Menu → Saved.":"Removed from Saved.";
      void refreshSavedList();
    }catch(error){feedback.textContent="Save failed: "+safeError(error);}
    finally{save.disabled=false;}
  });
  const showComments=element("button",null,"Comments");showComments.type="button";
  const commentsArea=element("div","social-comments");commentsArea.hidden=true;
  commentsArea.id="pulse-comments-"+String(activity.id||"post").replace(/[^a-zA-Z0-9_-]/g,"").slice(0,60)+"-"+(++commentsAreaSequence);
  showComments.setAttribute("aria-expanded","false");
  showComments.setAttribute("aria-controls",commentsArea.id);
  const form=commentForm(activity,feedback);form.hidden=true;
  showComments.addEventListener("click",async()=>{
    const reveal=commentsArea.hidden;
    commentsArea.hidden=!reveal;form.hidden=!reveal;
    showComments.setAttribute("aria-expanded",String(reveal));
    if(reveal)await loadComments(activity,commentsArea);
  });
  actions.append(like,showComments,save);
  if(activity.id&&authorId!==state.user.id){
    const reportPost=element("button",null,"Report post");reportPost.type="button";
    reportPost.addEventListener("click",async()=>{
      reportPost.disabled=true;
      const actor=state.user?.id,client=state.client;
      try{
        assertCurrentAccount(actor);
        const outcome=await hiddenOnReport.reportAndHide({forOwner:actor,kind:"post",id:activity.id,report:async()=>{
          await client.moderation.flag({entity_type:"stream:feeds:v3:activity",entity_id:activity.id,reason:"member_safety_review"});
          assertCurrentAccount(actor);
        },persist:async()=>{assertCurrentAccount(actor);
          return secured(SOCIAL_API,{action:"hide_reported_content",kind:"post",id:activity.id});}});
        // Immediate, reporter-only: every on-screen copy (feed, linked
        // post) goes; Saved re-renders without it. Nothing is deleted
        // globally and the author is not notified.
        const active=document.activeElement;
        const copies=[...document.querySelectorAll("[data-pulse-post-id]")]
          .filter(node=>node.dataset.pulsePostId===activity.id);
        const savedList=$("#pulseSavedList");
        const hadFocus=copies.some(node=>node.contains(active))||
          Boolean(savedList&&savedSnapshot.owner===actor&&savedList.contains(active));
        copies.forEach(node=>node.remove());
        if(savedSnapshot.owner===actor)renderSavedList();
        if(hadFocus||(active&&!active.isConnected))focusStatus();
        status(outcome.persisted
          ?"Post reported and hidden for you. No one else is affected."
          :"Post reported and hidden for you this session; the hide could not be saved. No one else is affected.");
      }catch(error){if(!accountChanged)feedback.textContent="Report failed: "+safeError(error);}
      finally{reportPost.disabled=false;}
    });
    actions.append(reportPost);
  }
  if(isShareablePost(activity)){
    // Sharing is always the member's action, performed on Facebook's own screen.
    // This does not publish to or grant privileges over the official NBL Facebook Page.
    const share=element("a",null,"Share to Facebook");
    share.href=facebookShareLink(activity.id);
    share.target="_blank";
    share.rel="noopener noreferrer";
    share.setAttribute("aria-label","Share this public NBL post to your Facebook account");
    // A click is NOT proof the external share completed.
    share.addEventListener("click",()=>announcePulseMetric("pulse_share_link_opened"));
    actions.append(share);
    // Copy link (Assignment 001 GAP 4): the post link itself, beside the
    // Facebook share. Copying is local; it never claims a share happened.
    const copyLink=element("button",null,"Copy link");copyLink.type="button";
    copyLink.setAttribute("aria-label","Copy a link to this post");
    copyLink.addEventListener("click",async()=>{
      const copied=await copyTextToClipboard(nblPostLink(activity.id));
      feedback.textContent=copied?"Post link copied.":"Could not copy the link in this browser.";
      if(copied)announcePulseMetric("pulse_copy_link");
    });
    actions.append(copyLink);
  }
  if(isShareablePost(activity)&&authorId===state.user?.id&&state.me?.role==="founder"){
    actions.append(founderFacebookShareButton({
      activity,invoke:(path,payload)=>secured(META_COMMUNITY_API+path,payload),feedback
    }));
  }
  // Only the Founder can send an already-published original Pulse photo to
  // the official @nbl_world Instagram asset. This never auto-shares member posts.
  const ownPublicPhoto=activity.visibility==="public"&&activity.type==="post"&&
    authorId===state.user?.id&&state.me?.role==="founder"&&
    !["remove","shadow","shadow_block","bounce"].includes(String(activity.moderation?.action||"").toLowerCase())&&
    Array.isArray(activity.attachments)&&activity.attachments.length===1&&
    activity.attachments[0]?.type==="image"&&
    Boolean(trustedMediaLink(activity.attachments[0]?.image_url));
  if(ownPublicPhoto){
    const photo=activity.attachments[0];
    const instagram=element("button",null,"Send to Instagram");instagram.type="button";
    let containerId=null,done=false;
    instagram.setAttribute("aria-label","Prepare your Pulse photo for NBL Instagram @nbl_world");
    instagram.addEventListener("click",async()=>{
      if(done||instagram.disabled)return;
      instagram.disabled=true;
      try{
        assertCurrentAccount(authorId);
        if(!containerId){
          // Meta creates a private media container; this is not a live post.
          feedback.textContent="Preparing your Pulse photo for Instagram…";
          const result=await secured(INSTAGRAM_API+"/publish/prepare",{
            confirm:"prepare",image_url:photo.image_url,caption:String(activity.text||"").slice(0,1500)
          });
          if(!/^\d{6,30}$/.test(String(result.container_id||"")))throw new Error("Instagram preparation did not return a media container.");
          containerId=result.container_id;
          instagram.textContent="Publish to @nbl_world";
          instagram.setAttribute("aria-label","Publish the prepared Pulse photo to the official NBL Instagram account");
          feedback.textContent="Instagram photo prepared. Tap Publish to @nbl_world to post it.";
        }else{
          if(!window.confirm("Publish this Pulse photo and caption to @nbl_world on Instagram?"))return;
          feedback.textContent="Publishing to @nbl_world…";
          const result=await secured(INSTAGRAM_API+"/publish/confirm",{
            confirm:"confirm",creation_id:containerId
          });
          if(result.published!==true)throw new Error("Instagram has not confirmed publishing.");
          done=true;instagram.textContent="Published on Instagram";
          feedback.textContent="Published to @nbl_world.";
          if(typeof result.permalink==="string"&&/^https:\/\/(?:www\.)?instagram\.com\//.test(result.permalink)){
            const view=element("a","btn small","View Instagram post");
            view.href=result.permalink;view.target="_blank";view.rel="noopener noreferrer";
            feedback.append(" ",view);
          }
        }
      }catch(error){
        const why=String(error?.message||"");
        feedback.textContent=why==="meta_media_prepare_rejected"
          ?"Instagram rejected this image. Post one JPG photo on Pulse, then try again."
          :why==="media_container_not_ready"
          ?"Instagram is processing the photo. Tap Publish to @nbl_world again shortly."
          :"Instagram: "+safeError(error);
      }finally{instagram.disabled=done;}
    });
    actions.append(instagram);
  }
  // Founder-only Instagram Reels publishing, using the existing verified media upload.
  // Publishing requires a second explicit confirmation after Meta prepares the video.
  const ownPublicVideo=activity.visibility==="public"&&activity.type==="post"&&
    authorId===state.user?.id&&state.me?.role==="founder"&&
    !["remove","shadow","shadow_block","bounce"].includes(String(activity.moderation?.action||"").toLowerCase())&&
    Array.isArray(activity.attachments)&&activity.attachments.length===1&&
    activity.attachments[0]?.type==="video"&&
    Boolean(trustedMediaLink(activity.attachments[0]?.asset_url));
  if(ownPublicVideo){
    const video=activity.attachments[0];
    const reel=element("button",null,"Prepare Instagram Reel");reel.type="button";
    // Keep progress and errors in sight beside the action, not below a long post.
    feedback.setAttribute("role","status");feedback.setAttribute("aria-live","polite");
    feedback.style.flexBasis="100%";
    let containerId=null,done=false,ready=false,failed=false;
    reel.addEventListener("click",async()=>{
      if(done||failed||reel.disabled)return;
      reel.disabled=true;
      try{
        assertCurrentAccount(authorId);
        if(!containerId){
          reel.textContent="Preparing Instagram Reel…";
          feedback.textContent="Sending the Reel to Instagram for processing…";
          const result=await secured(INSTAGRAM_API+"/publish/prepare",{
            confirm:"prepare",media_type:"REELS",video_url:video.asset_url,
            caption:String(activity.text||"").slice(0,1500)
          });
          if(!/^\d{6,30}$/.test(String(result.container_id||"")))throw new Error("Instagram did not return a Reel container.");
          containerId=result.container_id;
          reel.textContent="Check Reel status";
          feedback.textContent="Instagram received the Reel. Tap Check Reel status after it processes; nothing has been published yet.";
        }else if(!ready){
          reel.textContent="Checking Reel status…";
          const result=await secured(INSTAGRAM_API+"/publish/status",{
            confirm:"status",creation_id:containerId
          });
          const status=String(result.status_code||"UNKNOWN");
          if(status==="FINISHED"){
            ready=true;
            reel.textContent="Publish Reel to @nbl_world";
            feedback.textContent="Instagram finished processing! Tap Publish Reel to @nbl_world when ready.";
          }else if(status==="IN_PROGRESS"){
            reel.textContent="Check Reel status";
            feedback.textContent="Instagram is still processing this Reel. No need to upload it again; check its status later.";
          }else if(status==="ERROR"){
            failed=true;
            reel.textContent="Instagram processing failed";
            feedback.textContent="Instagram failed to process this video. This container cannot be published. Check the MP4 encoding or source video.";
          }else if(status==="EXPIRED"){
            containerId=null;
            reel.textContent="Prepare Instagram Reel";
            feedback.textContent="Instagram expired this Reel draft. You can prepare a new one from the existing Pulse video.";
          }else if(status==="PUBLISHED"){
            done=true;
            reel.textContent="Already published on Instagram";
            feedback.textContent="Meta says this Reel is already published. Check @nbl_world before trying another.";
          }else{
            reel.textContent="Check Reel status";
            feedback.textContent="Meta did not report a known processing state. Nothing has been published by this check.";
          }
        }else{
          if(!window.confirm("Publish this video publicly as an Instagram Reel on @nbl_world?")){
            feedback.textContent="Publishing canceled; nothing was posted to Instagram.";
            reel.textContent="Publish Reel to @nbl_world";
            return;
          }
          reel.textContent="Publishing Reel…";
          feedback.textContent="Instagram confirmed processing is complete. Publishing Reel…";
          const result=await secured(INSTAGRAM_API+"/publish/confirm",{
            confirm:"confirm",creation_id:containerId,media_type:"REELS"
          });
          if(result.published!==true)throw new Error("Instagram did not confirm publishing.");
          done=true;
          reel.textContent="Reel published on Instagram";
          feedback.textContent="Instagram Reel published on @nbl_world.";
          if(typeof result.permalink==="string"&&/^https:\/\/(?:www\.)?instagram\.com\//.test(result.permalink)){
            const view=element("a","btn small","View Instagram Reel");
            view.href=result.permalink;view.target="_blank";view.rel="noopener noreferrer";
            feedback.append(" ",view);
          }
        }
      }catch(error){
        reel.textContent=containerId?(ready?"Publish Reel to @nbl_world":"Check Reel status"):"Prepare Instagram Reel";
        const why=String(error?.message||"");
        if(why==="media_container_expired"){
          containerId=null;ready=false;
          reel.textContent="Prepare Instagram Reel";
          feedback.textContent="Instagram expired this Reel draft. Prepare it again from the Pulse post.";
        }else if(why==="media_container_failed"){
          failed=true;
          reel.textContent="Instagram processing failed";
          feedback.textContent="Instagram could not process this video. The same draft will not publish; check the original MP4.";
        }else if(why==="media_container_already_published"){
          done=true;
          reel.textContent="Already published on Instagram";
          feedback.textContent="Meta reports this Reel was already published. Check @nbl_world.";
        }else if(why==="media_container_not_ready"){
          ready=false;
          reel.textContent="Check Reel status";
          feedback.textContent="Instagram is processing this video; check status before publishing again.";
        }else if(why==="meta_media_prepare_rejected"){
          feedback.textContent="Instagram rejected this video during preparation. Check the MP4 format and source URL.";
        }else{
          feedback.textContent="Instagram Reel: "+safeError(error);
        }
      }finally{reel.disabled=done||failed;}
    });
    actions.append(reel,feedback);
  }
  if(signedActor&&authorId!==state.user.id){
    const follow=element("button",null,"Follow");follow.type="button";
    let following=false;
    follow.addEventListener("click",async()=>{
      follow.disabled=true;
      try{
        if(!following){
          await state.client.getOrCreateFollows({follows:[{source:state.timeline.feed,target:"user:"+authorId}]});
          following=true;follow.textContent="Unfollow";
        }else{
          await state.client.getOrCreateUnfollows({follows:[{source:state.timeline.feed,target:"user:"+authorId}]});
          following=false;follow.textContent="Follow";
        }
        feedback.textContent=following?"Following this creator.":"Creator unfollowed.";
      }catch(error){feedback.textContent=safeError(error);}
      finally{follow.disabled=false;}
    });
    actions.append(follow);
    // Stream Feeds is PUBLIC social activity only. Look up the author's actual
    // NBL handle through the protected NBL backend, then open our existing
    // Messenger. No Stream Chat, new inbox, automatic DM, or credit usage.
    const message=element("button",null,"Message");message.type="button";
    message.setAttribute("aria-label","Message this NBL creator");
    message.addEventListener("click",async()=>{
      message.disabled=true;
      try{
        const result=await secured(SOCIAL_API,{action:"social_profile",userId:authorId});
        const handle=String(result.profile?.handle||"");
        if(!/^[A-Za-z0-9_-]{2,64}$/.test(handle))
          throw new Error("This creator cannot receive messages.");
        if(location.pathname.startsWith("/pulse"))showPulseMemberInbox(handle);
        else {
          const url=new URL("/messenger/",location.origin);
          url.searchParams.set("dm",handle);
          location.assign(url.pathname+url.search);
        }
      }catch(error){feedback.textContent="Pulse Connect could not open: "+safeError(error);}
      finally{message.disabled=false;}
    });
    actions.append(message);
  }
  const media=element("div","social-media");
  for(const attachment of activity.attachments||[]){
    if(!attachment||!["image","video"].includes(attachment.type))continue;
    const address=trustedMediaLink(attachment.type==="image"?attachment.image_url:attachment.asset_url);
    if(!address)continue;
    if(attachment.type==="image"){
      const image=element("img");image.src=address;image.alt="Photo shared by "+authorLabel;
      image.loading="lazy";image.decoding="async";
      // A dead Stream CDN object must not leave a broken-image tile on the card.
      image.addEventListener("error",()=>image.remove(),{once:true});
      media.append(image);
    }else{
      const video=element("video");video.src=address;video.controls=true;
      video.preload="metadata";video.playsInline=true;video.setAttribute("aria-label","Video shared by "+authorLabel);
      media.append(video);
    }
  }
  mountPublicVideo(activity.custom,media);
  // Double-tap-to-like: only on cards that actually show media. The heart
  // pops over the media; unliking stays on the Like button.
  if(media.querySelector("video,img,iframe,.social-video-embed")){
    media.style.position="relative";
    const heart=element("span","pulse-big-heart","♥");
    heart.setAttribute("aria-hidden","true");
    media.append(heart);
    media.addEventListener("dblclick",()=>{
      if(liked)return;
      heart.classList.remove("pulse-pop");void heart.offsetWidth;heart.classList.add("pulse-pop");
      like.classList.remove("pulse-like-pop");void like.offsetWidth;like.classList.add("pulse-like-pop");
      void toggleLike();
    });
  }
  hydrateAvatar(authorId,avatar);
  hydrateAuthorName(authorId,authorName,avatar);
  card.append(head,time,text,media,meta,actions);
  if(!ownPublicVideo)card.append(feedback);
  card.append(form,commentsArea);
  cardStates.set(card,{
    key:cardContentKey(activity),
    update(next){
      meta.textContent=Number(next.comment_count||0)+" comments";
      if(!like.disabled){
        liked=Boolean((next.own_reactions||[]).some(reaction=>reaction.type==="like"));
        likeCount=Number(next.reaction_groups?.like?.count||0);
        paintLike();
      }
      if(!save.disabled){saved=Boolean((next.own_bookmarks||[]).length);paintSave();}
    }
  });
  return card;
}
async function loadLinkedPost(){
  if(linkedPostId===null)return;
  const panel=$("#sharedPost"),content=$("#sharedPostContent");
  panel.hidden=false;
  if(!isValidPostId(linkedPostId)){
    content.replaceChildren(element("p","social-feedback","That shared post link is invalid."));
    return;
  }
  content.replaceChildren(element("p","social-meta","Opening shared NBL post…"));
  const actorId=state.user?.id;
  try{
    assertCurrentAccount(actorId);
    const response=await state.client.getActivity({id:linkedPostId});
    assertCurrentAccount(actorId);
    const activity=response.activity;
    if(!isShareablePost(activity)||activity.id!==linkedPostId||deletedPostIds.has(activity.id)||hiddenOnReport.isHidden(actorId,"post",activity.id))
      throw new Error("This post is not publicly shareable.");
    content.replaceChildren(renderActivity(activity));
    announcePulseMetric("pulse_linked_post_opened");
  }catch{
    if(accountChanged)return;
    content.replaceChildren(element("p","social-feedback","This public NBL post is unavailable or you do not have access to it."));
  }
}
function friendListItem(item){
  const line=element("div","friend-entry");
  const who=element("strong",null,"@"+item.handle+(item.verified?" ✓":""));
  const current=element("span","social-meta",item.direction==="friends"?"Friends":item.direction==="incoming"?"Wants to be friends":"Request sent");
  const controls=element("div","social-actions");
  const choices=item.direction==="incoming"?[["friend_accept","Accept"],["friend_decline","Decline"]]:
    item.direction==="friends"?[["friend_remove","Remove friend"]]:[];
  for(const [action,title] of choices){
    const btn=element("button",null,title);btn.type="button";
    btn.addEventListener("click",async()=>{
      btn.disabled=true;
      try{
        await secured(SOCIAL_API,{action,handle:item.handle});
        status(title==="Accept"?"Friend request accepted.":title==="Decline"?"Request declined.":"Friend removed.");
        await loadFriends();
      }catch(error){status("Could not update friends: "+safeError(error));}
      finally{btn.disabled=false;}
    });
    controls.append(btn);
  }
  const picture=element("img","social-avatar");picture.src=trustedAvatarLink(item.avatarUrl)||"/NBL%20Pulse_Icon.png";
  picture.alt="@"+item.handle+" profile picture";picture.loading="lazy";line.prepend(picture);
  line.append(who,current,controls);
  return line;
}
// Public member discovery reuses the single NBL handle. The server excludes
// blocked members and protects University-only profiles.
function friendDirectoryKey(handle){return String(handle||"").replace(/^@/,"").toLowerCase();}
function directoryFriendState(handle){
  if(!friendDirectory.ready||friendDirectory.owner!==state.user?.id)return "unknown";
  return friendDirectory.byHandle.get(friendDirectoryKey(handle))||"none";
}
function paintDirectoryFriendButton(button){
  const handle=button.dataset.pulseFriendHandle, key=friendDirectoryKey(handle);
  const relation=directoryFriendState(handle), pending=friendDirectory.inFlight.has(key);
  button.disabled=accountChanged||pending||relation!=="none";
  button.textContent=pending?"Sending…":({friends:"Friends",incoming:"Review in Friends",outgoing:"Request sent",none:"Add friend",unknown:"Friend status unavailable"}[relation]||"Friend status unavailable");
}
function paintAllDirectoryFriendButtons(){
  document.querySelectorAll("[data-pulse-friend-handle]").forEach(paintDirectoryFriendButton);
}
function receiveDirectoryFriendSnapshot(actor,rows){
  assertCurrentAccount(actor);
  friendDirectory.owner=actor;
  friendDirectory.ready=true;
  friendDirectory.byHandle.clear();
  for(const row of rows){
    const key=friendDirectoryKey(row.handle);
    if(key&&["friends","incoming","outgoing"].includes(row.direction)){
      const previous=friendDirectory.byHandle.get(key);
      if(previous&&previous!==row.direction)friendDirectory.byHandle.set(key,"unknown");
      else friendDirectory.byHandle.set(key,row.direction);
    }
  }
  paintAllDirectoryFriendButtons();
}
function memberListItem(item){
  const line=element("div","friend-entry");
  const picture=element("img","social-avatar");
  picture.src=trustedAvatarLink(item.avatarUrl)||"/NBL%20Pulse_Icon.png";
  picture.alt="Public profile photo for @"+item.handle;
  picture.loading="lazy";
  const who=element("strong",null,"@"+item.handle+(item.verified?" ✓":""));
  const controls=element("div","social-actions");
  if(item.self===true){
    controls.append(element("span","social-meta","You"));
    const account=element("a","btn small","My account");
    account.href="/account.html";
    controls.append(account);
  }else{
    const message=element("button","btn small","Message");
    message.type="button";
    message.addEventListener("click",()=>{
      if(location.pathname.startsWith("/pulse"))showPulseMemberInbox(item.handle);
      else location.assign("/messenger/?dm="+encodeURIComponent(item.handle));
    });
    const add=element("button","btn small","Add friend");
    add.type="button";add.dataset.pulseFriendHandle=item.handle;
    paintDirectoryFriendButton(add);
    add.addEventListener("click",async()=>{
      const actorId=state.user?.id,key=friendDirectoryKey(item.handle);
      if(accountChanged||directoryFriendState(item.handle)!=="none"||friendDirectory.inFlight.has(key))return;
      friendDirectory.inFlight.add(key);paintAllDirectoryFriendButtons();
      try{
        assertCurrentAccount(actorId);
        const result=await secured(SOCIAL_API,{action:"friend_request",handle:item.handle});
        assertCurrentAccount(actorId);
        if(!["friends","incoming","outgoing"].includes(result.state))throw new Error("Friend request status unavailable.");
        friendDirectory.sequence++;friendDirectory.byHandle.set(key,result.state);
        status(result.state==="friends"?"You're already friends.":result.state==="incoming"?"They already requested you. Accept in Friends.":"Friend request sent.");
        await loadFriends();
      }catch(error){
        if(!accountChanged&&state.user?.id===actorId)status("Friend request failed: "+safeError(error));
      }finally{
        if(!accountChanged&&state.user?.id===actorId){friendDirectory.inFlight.delete(key);paintAllDirectoryFriendButtons();}
      }
    });
    controls.append(message,add);
  }
  line.append(picture,who,controls);
  return line;
}
// Public profile deep link (e.g. /pulse/?profile=ShiaNBL, linked from the
// SHIA Facebook Page action button): opens the real member profile card
// after sign-in using the protected social_profile lookup. No DM is opened
// and no friend request is sent until the visitor taps the button.
async function openLinkedProfile(rawHandle){
  const handle=String(rawHandle||"").replace(/^@/,"");
  if(!/^[A-Za-z0-9_-]{3,30}$/.test(handle))return false;
  try{
    const actorId=state.user.id;
    const result=await secured(SOCIAL_API,{action:"social_profile",handle});
    assertCurrentAccount(actorId);
    const profile=result.profile||{};
    if(!/^[A-Za-z0-9_-]{3,30}$/.test(String(profile.handle||"")))throw new Error("Profile unavailable.");
    state.selected="friends";selectTab();
    await Promise.all([loadFriends(),loadMembers()]);
    assertCurrentAccount(actorId);
    const out=$("#pulseMemberItems");if(!out)return false;
    document.querySelector("#pulseLinkedProfile")?.remove();
    const card=element("article","friend-entry");card.id="pulseLinkedProfile";
    const picture=element("img","social-avatar");
    picture.src=trustedAvatarLink(profile.avatarUrl)||"/NBL%20Pulse_Icon.png";
    picture.alt="Public profile photo for @"+profile.handle;picture.loading="lazy";
    const copy=element("div");
    copy.append(element("strong",null,(profile.displayName?profile.displayName+" ":"")+"@"+profile.handle+(profile.verified?" ✓":"")));
    if(profile.bio)copy.append(element("p","social-meta",profile.bio));
    const controls=element("div","social-actions");
    if(profile.friendState==="friends"){
      controls.append(element("span","social-meta","Friends"));
      const message=element("button","btn small","Message");message.type="button";
      message.addEventListener("click",()=>showPulseMemberInbox(profile.handle));
      controls.append(message);
    }else if(profile.friendState==="outgoing"){
      controls.append(element("span","social-meta","Friend request sent"));
    }else if(profile.friendState==="incoming"){
      controls.append(element("span","social-meta","They sent you a friend request — accept in Friends below."));
    }else{
      const add=element("button","btn small","Add friend");add.type="button";
      add.addEventListener("click",async()=>{
        add.disabled=true;
        try{
          const sent=await secured(SOCIAL_API,{action:"friend_request",handle:profile.handle});
          status(sent.state==="friends"?"You're already friends.":"Friend request sent. The other member decides.");
          add.textContent="Request sent";await loadFriends();
        }catch(error){status("Friend request failed: "+safeError(error));add.disabled=false;}
      });
      controls.append(add);
    }
    copy.append(controls);card.append(picture,copy);out.prepend(card);
    card.scrollIntoView({block:"center"});
    status("Viewing @"+profile.handle+" on Pulse.");
    return true;
  }catch(error){
    if(!accountChanged)status("That Pulse profile is unavailable: "+safeError(error));
    return false;
  }
}
export async function loadMembers(offset=0){
  const out=$("#pulseMemberItems");
  if(offset===0)out.replaceChildren(element("p","social-meta","Finding NBL members…"));
  try{
    const actorId=state.user.id;
    const result=await secured(SOCIAL_API,{action:"members_recent",offset});
    assertCurrentAccount(actorId);
    const users=Array.isArray(result.users)?result.users:[];
    if(offset===0)out.replaceChildren();
    if(!users.length&&offset===0&&result.nextOffset===null){
      out.append(element("p","social-empty","No public NBL members to show yet."));
      return;
    }
    for(const member of users){
      if(typeof member.handle==="string"&&/^[A-Za-z0-9_-]{3,30}$/.test(member.handle))
        out.append(memberListItem(member));
    }
    if(Number.isSafeInteger(result.nextOffset)&&result.nextOffset>offset){
      const more=element("button","btn small","Load more NBL members");
      more.type="button";
      more.addEventListener("click",async()=>{
        more.disabled=true;
        more.textContent="Loading more members…";
        await loadMembers(result.nextOffset);
        more.remove();
      });
      out.append(more);
    }
  }catch(error){
    if(!accountChanged)
      out.append(element("p","social-feedback","Member directory unavailable: "+safeError(error)));
  }
}

export async function loadFriends(){
  const out=$("#friendItems"),actorId=state.user?.id,seq=++friendDirectory.sequence;
  out.replaceChildren(element("p","social-meta","Loading your NBL friends…"));
  if(friendDirectory.owner!==actorId){friendDirectory.ready=false;friendDirectory.byHandle.clear();paintAllDirectoryFriendButtons();}
  try{
    assertCurrentAccount(actorId);
    const result=await secured(SOCIAL_API,{action:"friends_list"});
    assertCurrentAccount(actorId);
    if(seq!==friendDirectory.sequence)return;
    if(!Array.isArray(result.connections))throw new Error("Friends response unavailable.");
    const rows=result.connections;
    receiveDirectoryFriendSnapshot(actorId,rows);
    const incomingRows=rows.filter(row=>row.direction==="incoming");
    const incoming=incomingRows.length;
    document.querySelectorAll("[data-friend-request-badge]").forEach(badge=>{badge.hidden=!incoming;badge.textContent=incoming?String(incoming):"";});
    const alert=$("#pulseFriendRequestAlert"),alertText=$("#pulseFriendRequestAlertText");
    if(alert&&alertText){alert.hidden=!incoming;alertText.textContent=incoming?(" @"+incomingRows[0].handle+" wants to be friends"+(incoming>1?" · "+incoming+" requests":"")):"";}
    out.replaceChildren();
    if(!rows.length){out.append(element("p","social-empty","No requests yet. Send one using someone's NBL username."));return;}
    for(const [label,direction] of [["Friend requests","incoming"],["Friends","friends"],["Sent requests","outgoing"]]){
      const section=rows.filter(row=>row.direction===direction);
      if(!section.length)continue;
      out.append(element("h3",null,label));
      for(const item of section)out.append(friendListItem(item));
    }
  }catch(error){
    if(accountChanged||state.user?.id!==actorId||seq!==friendDirectory.sequence)return;
    friendDirectory.ready=false;friendDirectory.byHandle.clear();paintAllDirectoryFriendButtons();
    document.querySelectorAll("[data-friend-request-badge]").forEach(badge=>{badge.hidden=true;badge.textContent="";});
    const alert=$("#pulseFriendRequestAlert");if(alert)alert.hidden=true;out.replaceChildren(element("p","social-feedback","Friends unavailable: "+safeError(error)));
  }
}
async function requestFriend(event){
  event.preventDefault();
  const handle=$("#friendHandle").value.trim().replace(/^@/,"");
  if(!/^[A-Za-z0-9_-]{2,64}$/.test(handle)){status("Enter an NBL username.");return;}
  const button=$("#friendForm button[type=submit]");
  button.disabled=true;
  try{
    const result=await secured(SOCIAL_API,{action:"friend_request",handle});
    status(result.state==="friends"?"You're already friends.":result.state==="incoming"?"They already requested you. Accept in Friends.":"Friend request sent. The other member decides.");
    $("#friendHandle").value="";
    await loadFriends();
  }catch(error){status("Friend request failed: "+safeError(error));}
  finally{button.disabled=false;}
}

// Update one reused card from a fresh activity, without rebuilding it:
// comment count, caption, like count/state and save state change in place,
// so open comment sections, playing video and in-flight toggles survive.
function updateCardInPlace(card,activity){
  const current=cardStates.get(card);
  if(!current||current.key!==cardContentKey(activity))return false;
  current.update(activity);
  return true;
}
function renderFeed(rows){
  rows=hiddenOnReport.visibleRows(state.user?.id,"post",rows).filter(row=>!deletedPostIds.has(row.id)&&!row.deleted_at);
  const out=$("#feedItems");
  const emptyMessage=state.selected==="foryou"?"The For You feed is quiet. It needs real community activity to get started.":
    state.selected==="timeline"?"Follow NBL creators to see their posts here.":
    state.selected==="notification"?"No notifications yet.":"You haven't posted anything yet.";
  if(rows.some(row=>!row.id)){
    // Notification aggregation is a different shape than ordinary feed posts
    // and its rows carry no activity id, so they cannot be keyed: keep the
    // full-replace fallback for feeds that contain them.
    out.replaceChildren();
    if(!rows.length){out.append(element("p","social-empty",emptyMessage));return;}
    for(const entry of rows){
      if(entry.id)out.append(renderActivity(entry));
      else {
        const n=element("article","social-card");
        n.append(element("p","social-body",entry.text||entry.verb||entry.type||"Activity notification"));
        out.append(n);
      }
    }
    return;
  }
  // Diffed render (Assignment 001 GAP 1): reuse the existing cards keyed by
  // data-pulse-post-id, update counts in place, insert new cards in order
  // and remove vanished ones — a Stream subscription update must never
  // destroy scroll position, open comment sections, playing video or
  // like-button state. Non-card children other than the search note
  // (loading/empty lines) are dropped; the search note is owned by
  // redesign.mjs and stays where it is.
  for(const child of [...out.children]){
    if(!child.matches("[data-pulse-post-id]")&&!child.classList.contains("pulse-search-empty"))child.remove();
  }
  if(!rows.length){out.replaceChildren(element("p","social-empty",emptyMessage));return;}
  const existing=new Map();
  out.querySelectorAll("[data-pulse-post-id]").forEach(card=>existing.set(card.dataset.pulsePostId,card));
  let anchor=null;
  const seen=new Set();
  for(const entry of rows){
    let card=existing.get(entry.id);
    if(card&&!updateCardInPlace(card,entry)){card.remove();card=null;}
    if(!card)card=renderActivity(entry);
    seen.add(entry.id);
    const next=anchor?anchor.nextSibling:out.firstChild;
    if(card!==next)out.insertBefore(card,next);
    anchor=card;
  }
  for(const [id,card] of existing)if(!seen.has(id))card.remove();
}
// Saved Beats (Assignment 001 GAP 3): the real list behind Menu → Saved,
// read from the signed-in member's Stream bookmarks. No local-only copy:
// the list is only what queryBookmarks returns.
function applySavedSearch(){
  const note=$("#pulseSavedStatus"),search=$("#pulseSavedSearch");
  // Stale/account-switch guard: never show another account's snapshot.
  if(accountChanged||savedSnapshot.owner!==state.user?.id){clearSavedSnapshot();return;}
  const query=String(search?.value||"").trim().toLowerCase();
  const visible=new Set(filterSavedMarks(savedSnapshot.entries.map(entry=>entry.mark),query,activity=>displayedCaption(activity)));
  let shown=0;
  for(const entry of savedSnapshot.entries){const show=visible.has(entry.mark);entry.item.hidden=!show;if(show)shown++;}
  if(note)note.textContent=savedSearchStatus(shown,savedSnapshot.entries.length,query);
}
function renderSavedList(){
  const list=$("#pulseSavedList"),search=$("#pulseSavedSearch");
  if(search&&!savedSearchWired){savedSearchWired=true;search.addEventListener("input",()=>{applySavedSearch();});}
  if(!list)return;
  list.replaceChildren();savedSnapshot.entries=[];
  for(const mark of validSavedMarks(savedSnapshot.marks||[])){
    const activity=mark.activity;
    if(hiddenOnReport.isHidden(state.user?.id,"post",activity.id))continue;
    const item=element("button","pulse-saved-item");item.type="button";
    const authorId=String(activity.user?.id||activity.user_id||"");
    const author=element("strong",null,/^user_[A-Za-z0-9_-]+$/.test(authorId)?"NBL member":activity.user?.name||"NBL member");
    const caption=element("span","pulse-saved-caption",displayedCaption(activity).split("\n")[0].slice(0,90)||"Saved Beat");
    const thumb=(activity.attachments||[]).find(a=>a?.type==="image"&&trustedMediaLink(a.image_url));
    if(thumb){
      const img=element("img","pulse-saved-thumb");img.src=trustedMediaLink(thumb.image_url);img.alt="";img.loading="lazy";
      item.append(img);
    }
    const copy=element("span","pulse-saved-copy");copy.append(author,caption);item.append(copy);
    item.setAttribute("aria-label","Open saved Beat by "+author.textContent);
    item.addEventListener("click",()=>{void openSavedBeat(activity.id);});
    hydrateAuthorName(authorId,author);
    savedSnapshot.entries.push({mark,item});
    list.append(item);
  }
  applySavedSearch();
}
async function refreshSavedList(){
  const list=$("#pulseSavedList"),note=$("#pulseSavedStatus");
  if(!list||!state.client)return;
  const actor=state.user?.id,epoch=++savedEpoch;
  try{
    assertCurrentAccount(actor);
    const result=await state.client.queryBookmarks({filter:{},limit:20});
    assertCurrentAccount(actor);
    if(epoch!==savedEpoch)return;
    if(!Array.isArray(result?.bookmarks))throw Error("Saved Beats response unavailable.");
    // One provider request per menu open / save / remove refresh. The
    // snapshot is owner-scoped; search then filters it locally only.
    savedSnapshot.owner=actor;savedSnapshot.marks=result.bookmarks;
    renderSavedList();
  }catch(error){
    if(accountChanged||epoch!==savedEpoch)return;
    clearSavedSnapshot();
    if(note)note.textContent="Saved Beats could not load: "+safeError(error);
  }
}
// A saved Beat opens on Home: switch to the For You feed and scroll to the
// card when it is in the current feed; otherwise say so honestly instead
// of pretending the post opened.
function openSavedBeat(id){
  if(!isValidPostId(id)||hiddenOnReport.isHidden(state.user?.id,"post",id))return;
  document.querySelector('[data-view="home"][data-feed="foryou"]')?.click();
  const scrollToCard=()=>{
    const card=document.querySelector('[data-pulse-post-id="'+CSS.escape(id)+'"]');
    if(!card)return false;
    card.scrollIntoView({block:"center"});
    return true;
  };
  if(scrollToCard())return;
  setTimeout(()=>{
    if(!scrollToCard())
      document.dispatchEvent(new CustomEvent("pulse:toast",{detail:{message:"That saved Beat is not in your current feed."}}));
  },900);
}
async function loadFeed(){
  if(!state.client)return;
  const epoch=++feedEpoch;
  if(state.selected==="friends"){await Promise.all([loadFriends(),loadMembers()]);return;}
  const selected=state.selected;
  state.unsubscribe?.();state.unsubscribe=null;
  $("#feedTitle").textContent=LABELS[selected];
  // GAP 1: render the cached rows instantly when this feed was visited
  // before; the background refresh below replaces them with live data.
  // Only a never-visited feed shows the "Loading…" line.
  const cached=feedCache.get(selected);
  if(cached&&Date.now()-cached.at<=10000&&state.clerk?.user?.id===state.user?.id&&!accountChanged)renderFeed(cached.rows);
  else $("#feedItems").replaceChildren(element("p","social-meta","Loading "+LABELS[selected]+"…"));
  status("Refreshing "+LABELS[selected]+"…");
  try{
    const actorId=state.user.id;
    assertCurrentAccount(actorId);
    const feed=state.client.feed(selected,actorId);
    // Home shows the most recent eight public Beats we can actually access,
    // including the member's own new posts. No copying or reposting an activity.
    // My Posts remains the member's separate history view.
    const ownFeed=selected==="foryou"?state.client.feed("user",actorId):null;
    let response,ownResponse,primaryReady=true,ownReady=false;
    if(ownFeed){
      const results=await Promise.allSettled([
        feed.getOrCreate({watch:true,limit:20}),
        ownFeed.getOrCreate({watch:true,limit:20})
      ]);
      if(results[0].status==="rejected"&&results[1].status==="rejected")throw results[0].reason;
      primaryReady=results[0].status==="fulfilled";
      ownReady=results[1].status==="fulfilled";
      response=primaryReady?results[0].value:null;
      ownResponse=ownReady?results[1].value:null;
    }else response=await feed.getOrCreate({watch:true,limit:20});
    assertCurrentAccount(actorId);
    if(selected!==state.selected||epoch!==feedEpoch)return;
    state.feed=feed;
    let primaryRows=primaryReady?(feed.state?.getLatestValue()?.activities||response?.activities||[]):[];
    let ownRows=ownReady?(ownFeed.state?.getLatestValue()?.activities||ownResponse?.activities||[]):[];
    const stillViewing=()=>!accountChanged&&epoch===feedEpoch&&state.selected===selected&&state.clerk?.user?.id===actorId;
    const show=()=>{
      if(!stillViewing())return;
      const rows=ownFeed?recentHomeBeats([primaryRows,ownRows],{limit:8}):primaryRows;
      if(publicCacheable(rows))feedCache.set(selected,{rows,at:Date.now()});
      else feedCache.delete(selected);
      renderFeed(rows);
    };
    show();
    newBeatTracker.prime(primaryRows);
    if(ownFeed)newBeatTracker.prime(ownRows);
    const unsubs=[];
    if(primaryReady&&feed.state?.subscribeWithSelector){
      unsubs.push(feed.state.subscribeWithSelector(
        s=>({activities:s.activities}),current=>{
          if(!stillViewing())return;
          primaryRows=current.activities||[];
          show();
          const fresh=newBeatTracker.collect(primaryRows,actorId);
          if(fresh.length)void announceNewBeat(fresh[0],actorId);
        }));
    }
    if(ownReady&&ownFeed?.state?.subscribeWithSelector){
      unsubs.push(ownFeed.state.subscribeWithSelector(
        s=>({activities:s.activities}),current=>{
          if(!stillViewing())return;
          ownRows=current.activities||[];
          show();
        }));
    }
    state.unsubscribe=unsubs.length?()=>{for(const stop of unsubs)stop?.();}:null;
    status(LABELS[selected]+" ready.");
    announcePulseMetric("pulse_feed_loaded");
  }catch(error){
    if(accountChanged||epoch!==feedEpoch||selected!==state.selected)return;
    feedCache.delete(selected);
    $("#feedItems").replaceChildren(element("p","social-feedback",safeError(error)));
    status("Stream Feeds could not load. Existing NBL messages remain available.");
  }
}
async function saveProfileAvatar(){
  if(!state.client||!state.clerk?.isSignedIn)return;
  const file=$("#profileAvatarFile").files?.[0],notice=$("#profileAvatarStatus"),button=$("#saveProfileAvatar");
  if(!file||!IMAGE_TYPES.has(file.type)||file.size<1||file.size>5*1024*1024){
    notice.textContent="Choose a JPEG, PNG or WebP picture up to 5 MB.";return;
  }
  const actorId=state.clerk.user.id;button.disabled=true;notice.textContent="Saving your profile picture…";
  let upload=null;
  try{
    upload=trustedMediaLink((await state.client.uploadImage({file})).file);
    if(!upload)throw new Error("Profile photo upload failed.");
    assertCurrentAccount(actorId);
    const updated=await secured(SOCIAL_API,{action:"profile_photo",avatarUrl:upload});
    assertCurrentAccount(actorId);
    state.me.avatarUrl=updated.avatarUrl;
    $("#identityAvatar").src=updated.avatarUrl||"/NBL%20Pulse_Icon.png";
    document.querySelector("#composerAvatar")?.setAttribute("src",updated.avatarUrl||"/NBL%20Pulse_Icon.png");
    avatarCache.delete(actorId);
    $("#profileAvatarFile").value="";
    notice.textContent="Profile picture saved for your NBL account.";
  }catch(error){
    if(upload)await state.client.deleteImage({url:upload}).catch(()=>{});
    notice.textContent="Picture not saved: "+safeError(error);
  }finally{button.disabled=false;}
}
async function publishPost(event){
  event.preventDefault();
  if(state.busy)return;
  if(!state.client||!state.user){
    status("Your NBL account is still connecting to Pulse. Refresh the page and try again.");
    return;
  }
  const text=$("#postText").value.trim();
  const videoLink=$("#videoLink").value.trim();
  let chosenVideo=videoLink?parsePublicVideo(videoLink):null;
  if(videoLink&&!chosenVideo){status("Use a public YouTube, Facebook post/video, Instagram post/Reel, or Threads post link.");return;}
  if(videoLink&&!$("#videoShareRights").checked){
    status("Please confirm the original public post allows embedding.");return;
  }
  const youtubeId=chosenVideo?.provider==="youtube"?chosenVideo.id:null;
  let files;
  try{files=selectedMedia();}catch(error){status(safeError(error));return;}
  if(!text&&!files.length&&!chosenVideo){status("Write something or attach a photo or video before posting.");return;}
  if(text.length>1500){status("Your post is too long.");return;}
  state.busy=true;
  const submit=$("#postForm button[type=submit]");submit.disabled=true;
  try{
    if(chosenVideo?.provider==="threads-share"){
      status("Resolving Threads share link to the original public post…");
      chosenVideo=await resolvePublicVideo(chosenVideo);
      if(!chosenVideo||chosenVideo.provider!=="threads")throw new Error("Threads link could not be resolved.");
    }
    const feed=state.client.feed("user",state.user.id);
    // A brand-new Clerk member may not yet have a Stream user feed.
    // Initialize it with their existing verified identity before publishing.
    await feed.getOrCreate({watch:false});
    assertCurrentAccount(state.user.id);
    const attachments=[];
    let result;
    try{
      for(const file of files){
        // Stream authenticates uploads with the member's own Clerk-derived identity.
        const image=IMAGE_TYPES.has(file.type);
        const response=image?await state.client.uploadImage({file}):await state.client.uploadFile({file});
        const trusted=trustedMediaLink(response?.file);
        if(!trusted)throw new Error("Upload did not return a trusted Stream media link.");
        attachments.push(image?{type:"image",image_url:trusted,custom:{nbl_media_mime:file.type}}:{type:"video",asset_url:trusted,custom:{}});
      }
      result=await feed.addActivity({type:"post",text:text||mediaCaption(attachments,Boolean(chosenVideo)),attachments,visibility:"public",
        ...(chosenVideo?{custom:youtubeId?{nbl_youtube_id:youtubeId}:{nbl_external_video_url:chosenVideo.url}}:{})});
    }catch(error){
      // Also clean up partial photo uploads when a later upload fails, rather
      // than only cleaning up when activity creation itself fails.
      for(const asset of attachments){
        try{
          if(asset.type==="image")await state.client.deleteImage({url:asset.image_url});
          else await state.client.deleteFile({url:asset.asset_url});
        }catch{}
      }
      throw error;
    }
    $("#postText").value="";$("#postCount").textContent="0 / 1500";
    $("#postMedia").value="";$("#postMedia").dispatchEvent(new Event("change",{bubbles:true}));$("#videoLink").value="";$("#videoShareRights").checked=false;
    $("#mediaSelection").textContent="Up to 4 photos (8 MB each) or 1 video (40 MB).";
    const modAction=String(result?.activity?.moderation?.action||result?.moderation?.action||"").toLowerCase();
    status(["remove","shadow","shadow_block","bounce"].includes(modAction)
      ?"Your post was submitted to moderation and may not be visible to others.":"Your NBL post was published.");
    announcePulseMetric("pulse_post_submitted");
    state.selected="user";selectTab();await loadFeed();
  }catch(error){status("Post not published: "+safeError(error));}
  finally{state.busy=false;submit.disabled=false;}
}
function selectTab(){
  document.querySelectorAll("[data-feed]").forEach(b=>b.setAttribute("aria-pressed",String(b.dataset.feed===state.selected)));
  const friends=state.selected==="friends";
  $("#friendsPanel").hidden=!friends;
  $("#feedPanel").hidden=friends;
  $(".social-compose").hidden=friends||state.selected==="notification";
}
async function boot(){
  $("#signIn").href=signInURL();
  // Refresh the real Saved list whenever the Menu view opens (redesign.mjs
  // owns view switching and announces it with pulse:view-change).
  document.addEventListener("pulse:view-change",(event)=>{
    if(event.detail?.view==="menu")void refreshSavedList();
  });
  $("#postForm").addEventListener("submit",publishPost);
  document.querySelector("#pulseNewBeatDismiss")?.addEventListener("click",()=>{
    const notice=$("#pulseNewBeatNotice");if(notice)notice.hidden=true;
  });
  // Cross-app invites are handled by Pulse-only /pulse/pulse-invites.mjs.
  $("#saveProfileAvatar").addEventListener("click",()=>{void saveProfileAvatar();});
  $("#friendForm").addEventListener("submit",requestFriend);
  $("#postMedia").addEventListener("change",()=>{
    try{
      const files=selectedMedia();
      $("#mediaSelection").textContent=files.length?files.map(file=>file.name).join(", "):"No media selected.";
    }catch(error){$("#mediaSelection").textContent=safeError(error);}
  });
  $("#postText").addEventListener("input",e=>{$("#postCount").textContent=e.target.value.length+" / 1500";});
  document.querySelectorAll("[data-feed]").forEach(button=>button.addEventListener("click",()=>{
    if(button.dataset.feed==="messages"){
      if(location.pathname.startsWith("/pulse"))showPulseMemberInbox();
      else location.assign("/messenger/");
      return;
    }
    if(!state.client||state.selected===button.dataset.feed)return;
    state.selected=button.dataset.feed;
    if(location.pathname.startsWith("/pulse")){
      const url=new URL(location.href);
      url.searchParams.delete("messages");url.searchParams.delete("dm");
      history.replaceState(history.state,"",url.pathname+url.search);
    }
    selectTab();
    void loadFeed();
  }));
  $("#refreshFeed").addEventListener("click",()=>{void loadFeed();});
  $("#signOut").addEventListener("click",async()=>{
    try{state.unsubscribe?.();await state.client?.disconnectUser?.();await state.clerk.signOut();location.assign("/pulse/");}
    catch{location.assign("/pulse/");}
  });
  try{
    const c=await clerk();
    initialNBLUserId=c.isSignedIn&&c.session?c.user?.id:null;
    c.addListener?.(handleNBLAccountChange);
    if(!initialNBLUserId){const linked=new URL(location.href).searchParams.get("profile");status(/^@?[A-Za-z0-9_-]{3,30}$/.test(linked||"")?"Sign in to view @"+linked.replace(/^@/,"")+" on Pulse.":"Sign in to connect your NBL profile.");return;}
    await session();
    assertCurrentAccount(initialNBLUserId);
    $("#guest").hidden=true;$("#identity").hidden=false;$("#socialApp").hidden=false;
    selectTab();
    if(location.pathname.startsWith("/pulse"))mountMemberInbox(payload=>secured(SOCIAL_API,payload),()=>accountChanged?null:state.clerk?.user?.id);
    let igEligible=state.me?.role==="founder";
    if(location.pathname.startsWith("/pulse")){
      if(state.me?.role==="founder")initMetaCommunity((path,payload)=>secured(META_COMMUNITY_API+path,payload));
      try{igEligible=(await secured(INSTAGRAM_API+"/inbox/access",{action:"access"})).eligible===true;}catch{}
      if(igEligible)mountInstagramInbox((path,payload)=>secured(INSTAGRAM_API+path,payload));
    }
    if(location.pathname.startsWith("/pulse"))mountUnifiedInbox({
       social:payload=>secured(SOCIAL_API,payload),
       instagram:(path,payload)=>secured(INSTAGRAM_API+path,payload),
       founder:igEligible
     });
     void loadFriends();
     await loadFeed();
    await loadLinkedPost();
    if(location.pathname.startsWith("/pulse")){
      const parameters=new URL(location.href).searchParams;
      const target=parameters.get("dm")||"";
      if(parameters.get("profile"))await openLinkedProfile(parameters.get("profile"));
      else if(parameters.get("instagram_dm")==="1"&&igEligible)
        document.querySelector('[data-pulse-inbox="instagram"]')?.click();
      else if(parameters.get("messages")==="1"||/^@?[A-Za-z0-9_-]{2,64}$/.test(target))
        showPulseMemberInbox(/^@?[A-Za-z0-9_-]{2,64}$/.test(target)?target:"");
    }
  }catch(error){
    status("Social integration not available: "+safeError(error));
  }
}
void boot();
