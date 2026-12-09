// NBL Pulse posting: existing Clerk, Stream, official Meta, TikTok and X APIs.
// Each button is an explicit member action. No provider is marked posted
// until the actual API returns a receipt. Go Live is deliberately untouched.
import {FeedsClient} from "https://esm.sh/@stream-io/feeds-client@2.9.0?bundle";
const ROOT="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/";
const CLERK_KEY="pk_live_Y2xlcmsubmV3YmVhbnNsYW5kLm9yZyQ";
const $=id=>document.getElementById(id);
const state={clerk:null,owner:"",client:null,uploaded:null,source:null,sourceURL:null,tkId:null,tkAccount:null,tkCreator:null,igContainer:null,igReady:false,igDone:false,locked:false,fbDone:false,official:false,fbConnected:false,igConnected:false,igReceipt:null,tkConnected:false,tkProduction:false,signedIn:false,metaLoginReady:false,xConnected:false,xConfigured:false,xDone:false,xAccount:null};
const text=()=> $("shareCaption").value.trim();
const file=()=> $("shareFile").files?.[0]||null;
const consent=()=> $("shareConsent").checked;
const metaPath=path=>state.official?path:"/member"+path;
const instagramApi=(kind,body)=>state.official?api("nbl-instagram-connect","/publish/"+kind,body):api("nbl-meta-community","/member/instagram/"+kind,{...body,...(state.igReceipt?{receipt:state.igReceipt}:{})});
function show(id,value){$(id).textContent=value;}
function errorText(e){return String(e?.message||"Service unavailable").replaceAll("_"," ").slice(0,220);}
function sameAccount(){return state.clerk?.user?.id===state.owner&&state.clerk?.session;}
async function token(){
 if(!sameAccount())throw Error("Sign in to NBL again.");
 const jwt=await state.clerk.session.getToken();
 if(!jwt||!sameAccount())throw Error("NBL sign-in expired.");
 return jwt;
}
async function api(slug,action,body,form=null){
 const auth=await token();
 const url=ROOT+slug+(action||"");
 if(form){for(const [key,value] of Object.entries(body||{}))form.set(key,String(value));}
 const options={method:"POST",headers:{"authorization":"Bearer "+auth,...(form?{}:{"content-type":"application/json"})},
  body:form||JSON.stringify(body),cache:"no-store",signal:AbortSignal.timeout(form?100000:25000)};
 const r=await fetch(url,options);
 const data=await r.json().catch(()=>({}));
 if(!sameAccount())throw Error("NBL account changed. Reload this page.");
 if(!r.ok||data.ok!==true){
  const err=Error(String(data.reason||"provider_request_failed"));
  err.publish_id=typeof data.publish_id==="string"?data.publish_id:null;
  throw err;
 }
 return data;
}
function currentSignature(){const f=file();return [f?.name||"",f?.size||0,f?.lastModified||0].join(":");}
function mediaKind(){const f=file();if(!f)return "text";if(f.type.startsWith("image/"))return "image";if(f.type.startsWith("video/"))return "video";return "invalid";}
function validate(){
 const f=file(),kind=mediaKind();
 if(!text()&&!f)throw Error("Add words, a picture, or a video.");
 if(!consent())throw Error("Confirm you have permission to share this content.");
 if(text().length>1500)throw Error("Caption is too long.");
 if(f&&(f.size<1||f.size>40*1024*1024))throw Error("This file must be 40 MB or less.");
 if(f&&kind==="image"&&!["image/jpeg","image/png","image/webp"].includes(f.type))throw Error("Choose a JPG, PNG or WebP picture.");
 if(f&&kind==="video"&&!["video/mp4","video/webm","video/quicktime"].includes(f.type))throw Error("Choose an MP4, MOV or WebM video.");
 return kind;
}
function locked(on){
 state.locked=on;
 for(const key of ["shareFacebook","shareInstagram","shareTikTok","shareTikTokCheck","shareX"]){
  const b=$(key);if(b&&!b.hidden)b.disabled=on||!sameAccount()||(key==="shareFacebook"&&!state.fbConnected)||(key==="shareInstagram"&&!state.igConnected)||(key==="shareTikTok"&&!state.tkConnected&&!state.tkProduction)||(key==="shareX"&&!state.xConnected||state.xDone);
 }
 $("connectMeta").disabled=on||!sameAccount()||!state.metaLoginReady;
 $("connectX").disabled=on||!sameAccount()||!state.xConfigured;
 $("disconnectX").disabled=on||!sameAccount()||!state.xConnected;
 for(const key of ["shareCaption","shareFile","shareConsent"])$(key).disabled=on||!sameAccount();
}
async function ensureStreamMedia(){
 const kind=validate();
 if(kind==="text")return null;
 const signature=currentSignature();
 if(state.uploaded?.signature===signature)return state.uploaded.url;
 const t=await token();
 const response=await fetch(ROOT+"nbl-stream",{method:"POST",
  headers:{"authorization":"Bearer "+t,"content-type":"application/json"},cache:"no-store",
  body:JSON.stringify({action:"session"}),signal:AbortSignal.timeout(15000)});
 const d=await response.json();
 if(!response.ok||d.ok!==true||d.user?.id!==state.owner||!d.key||!d.token)
  throw Error("Pulse media connection unavailable.");
 const client=new FeedsClient(d.key,{timeout:10000});
 await client.connectUser({id:d.user.id,name:d.user.name||"NBL member"},d.token);
 let result;
 try{
  const f=file();
  if(kind==="image"){
   // Meta's Instagram photo endpoint expects JPEG.
   const input=f.type==="image/jpeg"?f:await toJpeg(f);
   result=await client.uploadImage({file:input});
  }else result=await client.uploadFile({file:f});
 }finally{await client.disconnectUser?.().catch(()=>{});}
 const url=new URL(String(result?.file||""));
 if(url.protocol!=="https:"||!url.hostname.endsWith(".stream-io-cdn.com")||url.username||url.password||url.hash||url.port)
  throw Error("Pulse media upload was not verified.");
 state.uploaded={url:url.href,signature};
 return url.href;
}
async function toJpeg(f){
 const picture=await createImageBitmap(f);
 try{
  const canvas=document.createElement("canvas");
  canvas.width=picture.width;canvas.height=picture.height;
  if(canvas.width<1||canvas.height<1||canvas.width*canvas.height>28_000_000)throw Error("Image dimensions unsupported.");
  const ctx=canvas.getContext("2d");if(!ctx)throw Error("Photo conversion unavailable.");
  ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(picture,0,0);
  const blob=await new Promise((resolve,reject)=>canvas.toBlob(v=>v?resolve(v):reject(Error("Photo conversion failed.")),"image/jpeg",0.91));
  return new File([blob],f.name.replace(/\.[^.]+$/,"")+".jpg",{type:"image/jpeg"});
 }finally{picture.close();}
}
async function duration(f){
 const player=document.createElement("video"),url=URL.createObjectURL(f);
 try{
  player.preload="metadata";
  return await new Promise((resolve,reject)=>{
   const timer=setTimeout(()=>reject(Error("Could not read video duration.")),12000);
   player.onloadedmetadata=()=>{clearTimeout(timer);resolve(player.duration);};
   player.onerror=()=>{clearTimeout(timer);reject(Error("Video is not playable."));};
   player.src=url;
  });
 }finally{player.removeAttribute("src");player.load();URL.revokeObjectURL(url);}
}
function preview(){
 state.uploaded=null;state.igContainer=null;state.igReceipt=null;state.igReady=false;state.igDone=false;state.fbDone=false;state.tkId=null;state.xDone=false;
 $("shareInstagram").textContent="Prepare Instagram post";
 $("shareTikTokCheck").hidden=true;
 const f=file(),kind=mediaKind();
 $("sharePreview").hidden=true;$("photoPreview").hidden=true;
 if(state.sourceURL)URL.revokeObjectURL(state.sourceURL);
 state.sourceURL=f?URL.createObjectURL(f):null;
 if(kind==="image"){$("photoPreview").src=state.sourceURL;$("photoPreview").hidden=false;}
 if(kind==="video"){$("sharePreview").src=state.sourceURL;$("sharePreview").hidden=false;}
 show("shareFileStatus",!f?"Text-only posts work on Facebook and X. Instagram needs a photo or video; TikTok supports video through its connected posting flow.":f.name);
}
async function facebook(){
 if(state.locked||state.fbDone)return;
 try{
  const kind=validate();
  if(!confirm("Publish this content to your connected Facebook Page?"))return;
  locked(true);
  show("fbStatus","Sending to Facebook…");
  const url=kind==="text"?null:await ensureStreamMedia();
  const action=kind==="text"?"/facebook/publish":"/facebook/media-publish";
  const response=await api("nbl-meta-community",metaPath(action),
    {confirm:"publish",message:text(),...(url?{media_type:kind,media_url:url}:{})});
  if(!response.accepted&&!response.published)throw Error("Facebook did not confirm the post.");
  state.fbDone=true;
  show("fbStatus",kind==="video"?"Facebook received your video and is processing it.":"Posted to Facebook.");
  if(response.post_url){
   const a=document.createElement("a");a.href=response.post_url;a.target="_blank";a.rel="noopener noreferrer";a.textContent="View Facebook post";
   $("fbStatus").append(" ",a);
  }
 }catch(e){show("fbStatus","Facebook: "+errorText(e));}
 finally{locked(false);}
}
async function instagram(){
 if(state.locked||state.igDone)return;
 try{
  const kind=validate();
  if(kind==="text")throw Error("Instagram needs a photo or video with your caption.");
  locked(true);
  if(!state.igContainer){
   show("igStatus","Preparing media on Instagram…");
   const url=await ensureStreamMedia();
   const body={confirm:"prepare",caption:text(),...(kind==="video"?{media_type:"REELS",video_url:url}:{image_url:url})};
   const res=await instagramApi("prepare",body);
   if(!/^\d{6,30}$/.test(String(res.container_id||"")))throw Error("Meta did not issue a media receipt.");
   state.igContainer=res.container_id;state.igReceipt=res.receipt||null;
   state.igReady=state.official&&kind==="image";
   $("shareInstagram").textContent=state.igReady?"Publish Instagram photo":"Check Instagram processing";
   show("igStatus","Instagram received the media. The final publish is still yours to approve.");
  }else if(!state.igReady){
   const res=await instagramApi("status",{confirm:"status",creation_id:state.igContainer});
   if(res.ready===true){
    state.igReady=true;$("shareInstagram").textContent=kind==="image"?"Publish Instagram photo":"Publish Instagram Reel";
    show("igStatus","Instagram is ready. Tap Publish to finish.");
   }else if(res.terminal){
    state.igContainer=null;$("shareInstagram").textContent="Prepare Instagram post";
    throw Error("Instagram media failed or expired.");
   }else show("igStatus","Instagram is still processing. Check again.");
  }else{
   if(!confirm("Publish this content to your connected Instagram account?"))return;
   const out=await instagramApi("confirm",
     {confirm:"confirm",creation_id:state.igContainer});
   if(out.published!==true)throw Error("Instagram did not confirm posting.");
   state.igDone=true;show("igStatus","Published on Instagram.");
   $("shareInstagram").textContent="Published on Instagram";
   if(typeof out.permalink==="string"&&/^https:\/\/(?:www\.)?instagram\.com\//.test(out.permalink)){
    const a=document.createElement("a");a.href=out.permalink;a.target="_blank";a.rel="noopener noreferrer";a.textContent="View Instagram post";
    $("igStatus").append(" ",a);
   }
  }
 }catch(e){show("igStatus","Instagram: "+errorText(e));}
 finally{locked(false);}
}
async function tiktok(){
 if(state.locked)return;
 if(state.tkProduction){location.assign("/pulse/tiktok-callback.html");return;}
 if(state.tkId){show("tkStatus","This video was already sent to TikTok. Use Check TikTok post before trying again.");return;}
 try{
  const kind=validate(),f=file();
  if(kind!=="video"||!f||f.size>20*1024*1024)throw Error("Choose an MP4/MOV/WebM video under 20 MB for TikTok.");
  locked(true);show("tkStatus","Checking the connected TikTok account…");
  const connected=await api("nbl-tiktok-connect","",{action:"connection",mode:"sandbox"});
  if(!connected.connected||!connected.scopes?.includes("video.publish"))
   throw Error("Connect your authorized TikTok test account first.");
  const creator=await api("nbl-tiktok-connect","",{action:"creator",mode:"sandbox"});
  if(!creator.creator?.privacy_level_options?.includes("SELF_ONLY"))
   throw Error("This TikTok account does not allow private posting.");
  const seconds=await duration(f);
  if(!Number.isFinite(seconds)||seconds<=0||seconds>creator.creator.max_video_post_duration_sec)
   throw Error("TikTok does not accept this video duration.");
  if(!confirm("Post this video privately to your connected TikTok account?"))return;
  const form=new FormData();
  for(const [key,val] of Object.entries({account:connected.account_ref,kind:"direct",duration:String(seconds),title:text(),privacy:"SELF_ONLY",consent:"yes",
    comment:"no",duet:"no",stitch:"no",commercial:"no",own_brand:"no",paid_brand:"no",branded_consent:"no"}))form.set(key,val);
  form.set("file",f);
  show("tkStatus","Uploading video to TikTok…");
  const result=await api("nbl-tiktok-connect","",{action:"upload",mode:"sandbox"},form);
  if(!result.publish_id)throw Error("TikTok did not return a publishing receipt.");
  state.tkId=result.publish_id;$("shareTikTokCheck").hidden=false;
  show("tkStatus","TikTok accepted the upload. Check status to verify the actual post.");
 }catch(e){
  if(e.publish_id){state.tkId=e.publish_id;$("shareTikTokCheck").hidden=false;}
  show("tkStatus","TikTok: "+errorText(e));
 }finally{locked(false);}
}
async function tiktokStatus(){
 if(!state.tkId||state.locked)return;
 try{
  locked(true);
  const d=await api("nbl-tiktok-connect","",{action:"status",mode:"sandbox",publish_id:state.tkId});
  const states={PUBLISH_COMPLETE:"TikTok confirms the private post is published.",
   SEND_TO_USER_INBOX:"TikTok sent your draft to the mobile app; finish it there.",
   PROCESSING_UPLOAD:"TikTok is processing the upload.",PROCESSING_DOWNLOAD:"TikTok is processing the video.",
   FAILED:"TikTok reports that the post failed."};
  show("tkStatus",states[d.status]||"TikTok status: "+String(d.status||"unknown"));
 }catch(e){show("tkStatus","Status check unavailable: "+errorText(e));}
 finally{locked(false);}
}
async function xPost(){
 if(state.locked||state.xDone)return;
 try{
  validate();
  if(file())throw Error("X supports text-only posting in Pulse right now. Remove the photo or video.");
  const words=text();
  if(!words||[...words].length>280)throw Error("X text must be 1–280 characters.");
  if(!state.xConnected)throw Error("Connect your X account first.");
  if(!confirm("Publish this text to your connected X account? X may charge API credits."))return;
  locked(true);show("xStatus","Sending to X…");
  const result=await api("nbl-x-connect","",{action:"publish",confirm:"publish",text:words});
  if(result.published!==true||!/^[0-9]{1,30}$/.test(String(result.post_id||"")))throw Error("X did not confirm the post.");
  state.xDone=true;
  show("xStatus","Published to X.");
  if(typeof result.post_url==="string"&&/^https:\/\/x\.com\/i\/web\/status\/\d{1,30}$/.test(result.post_url)){
   const a=document.createElement("a");a.href=result.post_url;a.target="_blank";a.rel="noopener noreferrer";a.textContent="View X post";
   $("xStatus").append(" ",a);
  }
 }catch(e){show("xStatus","X: "+errorText(e));}
 finally{locked(false);}
}
async function xConnect(){
 if(state.locked||!sameAccount()||!state.xConfigured)return;
 try{
  locked(true);show("xStatus","Opening X authorization…");
  const result=await api("nbl-x-connect","",{action:"begin"});
  const u=new URL(result.authorization_url);
  if(u.protocol!=="https:"||u.hostname!=="x.com"||u.pathname!=="/i/oauth2/authorize")throw Error("Unexpected X authorization address.");
  location.assign(u.href);
 }catch(e){show("xStatus","X: "+errorText(e));locked(false);}
}
async function xDisconnect(){
 if(state.locked||!state.xConnected||!sameAccount())return;
 if(!confirm("Disconnect this X account from Pulse? Existing X posts remain on X."))return;
 try{
  locked(true);
  const r=await api("nbl-x-connect","",{action:"disconnect",confirm:"disconnect"});
  if(r.disconnected!==true)throw Error("X did not confirm the disconnection.");
  state.xConnected=false;state.xAccount=null;state.xDone=false;
  $("disconnectX").hidden=true;$("connectX").textContent="Connect X account";
  show("xStatus","X account disconnected. Posts already on X were not deleted.");
 }catch(e){show("xStatus","X: "+errorText(e));}
 finally{locked(false);}
}

async function start(){
 try{
  if(!window.Clerk){
   await new Promise((resolve,reject)=>{
    const tag=document.createElement("script");tag.src="https://clerk.newbeansland.org/npm/@clerk/clerk-js@6/dist/clerk.browser.js";
    tag.setAttribute("data-clerk-publishable-key",CLERK_KEY);
    tag.onload=resolve;tag.onerror=()=>reject(Error("Sign-in could not load."));
    document.head.append(tag);
   });
  }
  await window.Clerk.load();state.clerk=window.Clerk;
  state.owner=state.clerk.user?.id||"";
  if(!sameAccount())throw Error("Sign in to NBL through Pulse to post.");
  show("shareStatus","Signed in. Choose content and a destination.");
  const returned=new URL(location.href).searchParams.get("facebook_connect");
  if(returned){history.replaceState(null,"",location.pathname);if(returned==="select_one_managed_page")show("shareStatus","Meta returned multiple Pages or no eligible Page. Reconnect and select one Page you manage.");else if(returned!=="connected")show("shareStatus","Meta connection: "+returned.replaceAll("_"," "));}
  state.clerk.addListener?.(a=>{if(a.user?.id!==state.owner){state.fbConnected=false;state.igConnected=false;state.tkConnected=false;state.tkProduction=false;state.igReceipt=null;state.igContainer=null;state.tkId=null;state.xConnected=false;state.xConfigured=false;state.xDone=false;state.xAccount=null;locked(true);show("shareStatus","NBL account changed. Reload this page.");}});
  try{
   let fb=await api("nbl-meta-community","/member/status",{});
   state.official=fb.is_founder===true;
   if(state.official)fb=await api("nbl-meta-community","/status",{});
   state.fbConnected=fb.facebook_connected===true;
   state.igConnected=fb.instagram_connected===true;
   state.metaLoginReady=fb.facebook_login_ready===true;
   show("fbStatus",state.fbConnected?"Connected: "+String(fb.facebook_page||"Facebook Page"):"Connect your Facebook Page to post.");
   show("igStatus",state.igConnected?"Connected: "+(fb.instagram_account||"NBL Instagram"):"Connect a Facebook Page linked to your professional Instagram account.");
   $("connectMeta").textContent=state.fbConnected?"Reconnect or change your Meta account":"Connect your Meta account";
  }catch(e){show("fbStatus","Facebook account unavailable: "+errorText(e));show("igStatus","Instagram account unavailable.");}
  try{
   const config=await api("nbl-tiktok-connect","",{action:"configuration"});
   state.tkProduction=config.production===true;
   if(state.tkProduction){
    $("shareTikTok").textContent="Continue to TikTok";
    show("tkStatus","Connect and post to your own TikTok account. Choose visibility in the TikTok posting screen.");
   }else if(config.sandbox){
    const tk=await api("nbl-tiktok-connect","",{action:"connection",mode:"sandbox"});
    state.tkConnected=tk.connected===true;
    show("tkStatus",tk.connected?"TikTok connected for private posts.":"TikTok private testing is available to authorized test accounts; public access depends on TikTok approval.");
   }else show("tkStatus","TikTok connection is not available from the provider.");
  }catch(e){show("tkStatus","TikTok account unavailable: "+errorText(e));}
  try{
   const connected=new URL(location.href).searchParams.get("x_connect");
   if(connected){
    history.replaceState(null,"",location.pathname);
    show("xStatus",connected==="connected"?"X authorization received. Checking your linked account…":"X connection: "+connected.replaceAll("_"," "));
   }
   const x=await api("nbl-x-connect","",{action:"configuration"});
   state.xConfigured=x.configured===true;
   state.xConnected=x.connected===true;
   state.xAccount=typeof x.account==="string"?x.account:null;
   $("disconnectX").hidden=!state.xConnected;
   $("connectX").textContent=state.xConnected?"Reconnect/change X account":"Connect X account";
   show("xStatus",state.xConnected?"Connected: "+(state.xAccount||"X account")+". Text posts are ready.":
    state.xConfigured?"Connect your own X account to post text.":"X posting needs the NBL X developer app credentials.");
  }catch(e){show("xStatus","X account unavailable: "+errorText(e));}
  locked(false);
 }catch(e){show("shareStatus",errorText(e));locked(true);}
}
$("shareFile").addEventListener("change",preview);
$("shareCaption").addEventListener("input",()=>{
 state.fbDone=false;state.xDone=false;
 if(state.igContainer&&!state.igDone){
  state.igContainer=null;state.igReady=false;
  $("shareInstagram").textContent="Prepare Instagram post";
  show("igStatus","Caption changed. Prepare the Instagram post again.");
 }
});
$("connectMeta").addEventListener("click",async()=>{
 if(state.locked||!sameAccount())return;
 try{locked(true);const result=await api("nbl-meta-community",metaPath("/facebook/begin"),{});
  const u=new URL(result.authorization_url);
  if(u.protocol!=="https:"||u.hostname!=="www.facebook.com")throw Error("Unexpected authorization address.");
  location.assign(u.href);
 }catch(e){show("fbStatus",errorText(e));locked(false);}
});
$("shareFacebook").addEventListener("click",facebook);
$("shareInstagram").addEventListener("click",instagram);
$("shareTikTok").addEventListener("click",tiktok);
$("shareTikTokCheck").addEventListener("click",tiktokStatus);
$("shareX").addEventListener("click",xPost);
$("connectX").addEventListener("click",xConnect);
$("disconnectX").addEventListener("click",xDisconnect);
preview();void start();
