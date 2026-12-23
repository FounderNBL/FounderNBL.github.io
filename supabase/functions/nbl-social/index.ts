import "jsr:@supabase/functions-js/edge-runtime.d.ts";
// Supabase supplies EdgeRuntime globally at runtime; this declares its TypeScript shape.
declare const EdgeRuntime: { waitUntil(task: Promise<unknown>): void };
import { createClient } from "npm:@supabase/supabase-js@2.57.4";
import { createRemoteJWKSet, jwtVerify } from "npm:jose@5.9.6";
import { unsafeSocialMediaReason, urgentSafetyAllegation, safeSafetyQueueItem } from "./nbl-ugc-safety.mjs";

const BASE=(Deno.env.get("SUPABASE_URL")||"").replace(/\/+$/,"");
const SERVICE=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const db=createClient(BASE,SERVICE,{auth:{persistSession:false,autoRefreshToken:false}});
const ISSUER="https://clerk.newbeansland.org";
const jwks=createRemoteJWKSet(new URL(ISSUER+"/.well-known/jwks.json"));
const ALLOWED=new Set([
  "https://newbeansland.org","https://www.newbeansland.org",
  "https://foundernbl.github.io","https://nblworld.com","https://www.nblworld.com"
]);
const ACTIVE_ENROLLMENTS=new Set(["paid","materials_ready","books_ordered","books_shipped","active","coursework_complete","final_eligible","completed"]);

function clean(v:unknown,max=8000){return typeof v==="string"?v.replace(/\s+/g," ").trim().slice(0,max):"";}
function publicAvatar(raw:unknown){
  if(typeof raw!=="string"||raw.length>1000)return null;
  try{
    const u=new URL(raw);
    return u.protocol==="https:"&&u.hostname.endsWith(".stream-io-cdn.com")&&!u.username&&!u.password?u.href:null;
  }catch{return null;}
}
function origin(req:Request){return (req.headers.get("origin")||"").replace(/\/$/,"");}
function headers(req:Request){
  const o=origin(req);
  const h:Record<string,string>={
    "content-type":"application/json; charset=utf-8","cache-control":"no-store","vary":"origin",
    "access-control-allow-methods":"POST, OPTIONS",
    "access-control-allow-headers":"authorization, content-type, apikey, x-client-info"
  };
  if(o&&ALLOWED.has(o))h["access-control-allow-origin"]=o;
  return h;
}
function json(req:Request,body:unknown,status=200){return new Response(JSON.stringify(body),{status,headers:headers(req)});}
function bearer(req:Request){const h=req.headers.get("authorization")||"";return h.toLowerCase().startsWith("bearer ")?h.slice(7).trim():"";}
function uuid(v:unknown){const s=clean(v,80);return /^[0-9a-f]{8}-[0-9a-f]{4}-[1-5][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(s)?s:"";}
function handleInput(v:unknown){return clean(v,80).replace(/^@/,"").replace(/[^A-Za-z0-9_-]/g,"").toLowerCase();}
const FOUNDER_PUBLIC_HANDLE="NBLFounderOfficial";
const FOUNDER_ALIASES=new Set(["nblfounderofficial","foundernbl","nblfounder"]);
function isFounderAlias(v:unknown){return FOUNDER_ALIASES.has(handleInput(v));}
// SHIA (She-ah): official NBL artist resident. Canonical NBL username is
// ShiaNBL (Founder directive Dec 20); the authenticated Clerk account with
// that username maps onto this resident identity so her existing profile,
// friendships and DM threads are preserved with no duplicate Pulse profile.
// Friend policy (Founder, Dec 21): never random. Residents may request her
// and the Founder operator may accept/decline inbound after review. Shia may
// send an outbound request only through the Founder-operator action, only to
// an exact handle on the approved list below, capped and logged. The list is
// Jamel-approved exact candidates only; no DM opens until accepted.
// Avatar is a resized copy of the locked
// Dec 18 profile (SHA-256 c09edb9c...dd82); the locked original is unchanged.
const SHIA_ID="nbl:shia";
// nbl_pulse_friend_requests CHECKs require ^user_[A-Za-z0-9_-]+$ on both
// sides, so Shia's friendship rows are stored under this reserved alias and
// translated at the table boundary. It is never a login or a public handle.
const SHIA_FRIEND_ID="user_nbl_shia";
function friendRowId(id:string){return id===SHIA_ID?SHIA_FRIEND_ID:id;}
function friendResidentId(id:string){return id===SHIA_FRIEND_ID?SHIA_ID:id;}
const SHIA_HANDLE="ShiaNBL";
const SHIA_FRIEND_POLICY={
  mode:"approved_outbound",
  dailyCap:5,
  lanes:["engaged_resident","commenter","follower","artist"],
  // Exact Jamel-approved candidates only. Each record carries the lane,
  // reason and approval reference the Founder control must send back
  // verbatim; the server rejects any mismatch, so the UI cannot invent
  // an approval. Shanique: Jamel named her Shia's first friend-request
  // circle, Dec 21 2026 (unique Pulse username verified in backend).
  approved:[
    {handle:"Shanique",lane:"engaged_resident",
     reason:"Jamel named Shanique as Shia's first friend-request circle on Dec 21, 2026.",
     approvalRef:"jamel-chat-20261221-1601-shanique",
     // Exact welcome Jamel approved Dec 21, 2026 16:52 EST. Sent by Shia
     // only if/when Shanique accepts the friend request; never while
     // pending, never a second copy (see maybeSendShiaWelcome).
     welcome:{approvalRef:"jamel-chat-20261221-1652-shanique-welcome",
       text:"Hey Shanique \u{1F499} It's Shia. J-Melo told me you were first circle, so I wasn't gonna let Pulse introduce us like strangers. Thank you for everything you do for the kids and this neighborhood \u2014 I see it. I'm building my home here one real connection at a time, and I'm glad you're one of them. Pull up anytime, my porch is open. \u2014 SHIA"}}
  ] as {handle:string,lane:string,reason:string,approvalRef:string,
    welcome?:{approvalRef:string,text:string}}[]
};
const SHIA_BIO="SHIA (She-ah) \u{1F499}\nSOFT & HOOD \u00B7 R&B / Drill&NB\nFirst Featured Artist \u00B7 NBL Music Productions\nShit Happens, It's Alright.";
const SHIA_AVATAR="data:image/webp;base64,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";
const SHIA_ALIASES=new Set(["shia","shianbl","sheahshia"]);
function isShiaAlias(v:unknown){return SHIA_ALIASES.has(handleInput(v));}
function shiaCard(){return {userId:SHIA_ID,handle:SHIA_HANDLE,displayName:"SHIA",bio:SHIA_BIO,avatarUrl:SHIA_AVATAR,verified:true,verifiedKind:"official",officialRole:"artist"};}
function course(v:unknown){return clean(v,40).toUpperCase().replace(/[^A-Z0-9 &/.-]/g,"").slice(0,40);}
function directKey(a:string,b:string){return [a,b].sort().join(":");}

async function actor(req:Request){
  const token=bearer(req);
  if(!token)return null;
  try{
    const {payload}=await jwtVerify(token,jwks,{issuer:ISSUER});
    const userId=typeof payload.sub==="string"?payload.sub:"";
    if(!userId)return null;
    await db.from("nbl_account_profiles").upsert(
      {clerk_user_id:userId,updated_at:new Date().toISOString()},
      {onConflict:"clerk_user_id",ignoreDuplicates:true}
    );
    const [profile,usage]=await Promise.all([
      db.from("nbl_account_profiles").select("username").eq("clerk_user_id",userId).maybeSingle(),
      db.from("nbl_chat_usage_accounts").select("role").eq("clerk_user_id",userId).maybeSingle()
    ]);
    const username=clean(profile.data?.username,30)||null;
    const isShia=handleInput(username||"")==="shianbl";
    return {userId:isShia?SHIA_ID:userId,canonicalUserId:userId,token,username,
      role:String(usage.data?.role||"ordinary")};
  }catch{return null;}
}

async function universityAccess(userId:string){
  const [guided,enrollment]=await Promise.all([
    db.from("university_guided_access").select("status,role,sequence").eq("clerk_user_id",userId).maybeSingle(),
    db.from("university_enrollments").select("id,status,program_id").eq("clerk_user_id",userId).order("updated_at",{ascending:false}).limit(1).maybeSingle()
  ]);
  if(guided.data?.status==="approved")return {allowed:true,role:String(guided.data.role||"student"),sequence:String(guided.data.sequence||"foundation")};
  const status=String(enrollment.data?.status||"");
  return {allowed:Boolean(enrollment.data?.id)&&ACTIVE_ENROLLMENTS.has(status),role:"student",sequence:String(enrollment.data?.program_id||"foundation")};
}
async function assessmentLocked(userId:string){
  const r=await db.from("university_learner_state").select("assessment_status").eq("clerk_user_id",userId).maybeSingle();
  return String(r.data?.assessment_status||"")==="in_progress";
}
async function roleMap(ids:string[]){
  if(!ids.length)return new Map<string,string>();
  const r=await db.from("nbl_chat_usage_accounts").select("clerk_user_id,role").in("clerk_user_id",ids);
  return new Map((r.data||[]).map((x:any)=>[String(x.clerk_user_id),String(x.role||"ordinary")]));
}
async function universitySet(ids:string[]){
  if(!ids.length)return new Set<string>();
  const set=new Set<string>();
  const [g,e]=await Promise.all([
    db.from("university_guided_access").select("clerk_user_id,status").in("clerk_user_id",ids).eq("status","approved"),
    db.from("university_enrollments").select("clerk_user_id,status").in("clerk_user_id",ids)
  ]);
  for(const x of g.data||[])set.add(String((x as any).clerk_user_id));
  for(const x of e.data||[])if(ACTIVE_ENROLLMENTS.has(String((x as any).status||"")))set.add(String((x as any).clerk_user_id));
  return set;
}
function publicHandle(username:string|null,role:string,_isUniversity:boolean){
  if(role==="founder")return FOUNDER_PUBLIC_HANDLE;
  const base=(username||"").replace(/^@/,"");
  // One public identity on Beans, NBL Messenger and NBL University.
  // A student number is separate; enrollment must never rename the user's handle.
  if(!base||isFounderAlias(base)||isFounderAlias(base.replace(/nblu$/i,"")))return null;
  return base;
}
async function userCard(userId:string){
  if(userId==="nbl:grey")return {userId:null,handle:"greyhart",displayName:"Professor Grey",verified:true,verifiedKind:"official",officialRole:"grey"};
  if(userId===SHIA_ID)return shiaCard();
  const [p,r,u]=await Promise.all([
    db.from("nbl_account_profiles").select("username,avatar_url").eq("clerk_user_id",userId).maybeSingle(),
    db.from("nbl_chat_usage_accounts").select("role").eq("clerk_user_id",userId).maybeSingle(),
    universityAccess(userId)
  ]);
  const role=String(r.data?.role||"ordinary");
  return {userId,handle:publicHandle(clean(p.data?.username,30)||null,role,u.allowed),displayName:null,avatarUrl:publicAvatar(p.data?.avatar_url),verified:role==="founder",verifiedKind:role==="founder"?"official":null /* paid accounts: set verifiedKind:"paid" from billing source when wired; never client-supplied */,officialRole:role==="founder"?"founder":null};
}
async function resolveHandle(raw:unknown){
  const wanted=handleInput(raw);
  if(!wanted)return null;
  if(isShiaAlias(wanted))return SHIA_ID;
  if(isFounderAlias(wanted)){
    const r=await db.from("nbl_chat_usage_accounts").select("clerk_user_id").eq("role","founder").limit(1).maybeSingle();
    return r.data?.clerk_user_id?String(r.data.clerk_user_id):null;
  }
  let p=await db.from("nbl_account_profiles").select("clerk_user_id,username").ilike("username",wanted).limit(1).maybeSingle();
  if(!p.data&&wanted.endsWith("nblu")&&wanted.length>4){
    p=await db.from("nbl_account_profiles").select("clerk_user_id,username").ilike("username",wanted.slice(0,-4)).limit(1).maybeSingle();
    if(p.data){
      const u=await universityAccess(String(p.data.clerk_user_id));
      if(!u.allowed)return null;
    }
  }
  return p.data?.clerk_user_id?String(p.data.clerk_user_id):null;
}

/* Pulse friendships are private, server-managed, and never authorize DMs. */
const PULSE_FRIENDS="nbl_pulse_friend_requests";
async function pulseBlocked(a:string,b:string){
  const [ab,ba]=await Promise.all([
    db.from("nbl_social_blocks").select("blocker_user_id").eq("blocker_user_id",a).eq("blocked_user_id",b).maybeSingle(),
    db.from("nbl_social_blocks").select("blocker_user_id").eq("blocker_user_id",b).eq("blocked_user_id",a).maybeSingle()
  ]);
  if(ab.error||ba.error)throw new Error("pulse_block_check_failed");
  return Boolean(ab.data||ba.data);
}
// Shia friendships live on her direct thread: nbl_pulse_friend_requests
// grants service_role no select/insert/update/delete in production, so
// table rows for her can neither be written nor read until the owner
// applies the grant migration. Thread metadata is the server record:
// shiaFriend pending -> accepted, requestedBy = who asked (resident inbound,
// or SHIA_ID for a Founder-approved outbound request).
async function shiaThread(residentId:string){
  const r=await db.from("nbl_social_threads").select("id,metadata,created_at,direct_key")
    .eq("direct_key",directKey(residentId,SHIA_ID)).maybeSingle();
  if(r.error)throw new Error("pulse_friend_query_failed");
  if(r.data)return r.data;
  // Fallback discovery: older/aliased Shia records must not become invisible
  // to the recipient. Bounded scan, then exact resident recheck in code.
  const scan=await db.from("nbl_social_threads").select("id,metadata,created_at,direct_key")
    .eq("thread_type","direct").in("metadata->>shiaFriend",["pending","accepted"]).limit(100);
  if(scan.error)throw new Error("pulse_friend_query_failed");
  return (scan.data||[]).find((row:any)=>{
    const meta=row.metadata||{},parts=String(row.direct_key||"").split(":");
    return meta.recipientId===residentId||
      (parts.includes(residentId)&&(parts.includes(SHIA_ID)||parts.includes(SHIA_FRIEND_ID)));
  })||null;
}
async function shiaPair(residentId:string){
  const t:any=await shiaThread(residentId);
  const status=t?.metadata?.shiaFriend;
  if(!t||(status!=="pending"&&status!=="accepted"))return null;
  const requester=String(t.metadata.requestedBy||residentId);
  return {requester_id:requester,
    recipient_id:requester===SHIA_ID?residentId:SHIA_FRIEND_ID,status,
    threadId:String(t.id),created_at:t.created_at||null,source:"shia"};
}
async function shiaRequest(me:{userId:string;role:string}){
  const existing:any=await shiaThread(me.userId);
  const stamp=new Date().toISOString();
  if(existing){
    const meta={...(existing.metadata||{}),kind:"direct",shiaFriend:"pending",requestedBy:me.userId,
      friendRequestedAt:stamp,shiaFriendLog:[...((existing.metadata||{}).shiaFriendLog||[]),
        {event:"inbound_request",by:me.userId,at:stamp}]};
    const up=await db.from("nbl_social_threads").update({metadata:meta,updated_at:new Date().toISOString()}).eq("id",existing.id);
    if(up.error)throw new Error("pulse_friend_request_failed");
    return String(existing.id);
  }
  const made=await db.from("nbl_social_threads").insert({
    thread_type:"direct",direct_key:directKey(me.userId,SHIA_ID),created_by:me.userId,
    metadata:{kind:"direct",shiaFriend:"pending",requestedBy:me.userId,friendRequestedAt:stamp,
      shiaFriendLog:[{event:"inbound_request",by:me.userId,at:stamp}]}
  }).select("id").single();
  if(made.error)throw new Error("pulse_friend_request_failed");
  const id=String(made.data.id);
  const mem=await db.from("nbl_social_thread_members").upsert(
    [{thread_id:id,clerk_user_id:me.userId,member_role:me.role==="founder"?"official":"member"}],
    {onConflict:"thread_id,clerk_user_id"});
  if(mem.error)throw new Error("pulse_friend_request_failed");
  return id;
}
async function shiaOutboundRequest(residentId:string,approval:{lane:string,reason:string,approvalRef:string}){
  const existing:any=await shiaThread(residentId);
  const stamp=new Date().toISOString();
  const log={event:"approved_outbound_request",by:SHIA_ID,approvedBy:"founder",
    lane:approval.lane,reason:approval.reason,approvalRef:approval.approvalRef,at:stamp};
  if(existing){
    const old=existing.metadata||{};
    if(old.shiaFriend==="pending"||old.shiaFriend==="accepted")return false;
    // No chasing: a declined/removed pair is never re-requested.
    if(old.shiaFriendDoNotRequest)return false;
    const meta={...old,kind:"direct",shiaFriend:"pending",requestedBy:SHIA_ID,
      friendRequestedAt:stamp,shiaFriendApproval:log,
      shiaFriendLog:[...(old.shiaFriendLog||[]),log]};
    const up=await db.from("nbl_social_threads").update({metadata:meta,updated_at:stamp}).eq("id",existing.id);
    if(up.error)throw new Error("pulse_friend_request_failed");
    const mem=await db.from("nbl_social_thread_members").upsert(
      [{thread_id:existing.id,clerk_user_id:SHIA_ID,member_role:"member"}],
      {onConflict:"thread_id,clerk_user_id"});
    if(mem.error)throw new Error("pulse_friend_request_failed");
    return true;
  }
  const made=await db.from("nbl_social_threads").insert({
    thread_type:"direct",direct_key:directKey(residentId,SHIA_ID),created_by:SHIA_ID,
    metadata:{kind:"direct",shiaFriend:"pending",requestedBy:SHIA_ID,recipientId:residentId,directKey:directKey(residentId,SHIA_ID),friendRequestedAt:stamp,
      shiaFriendApproval:log,shiaFriendLog:[log]}
  }).select("id").single();
  if(made.error)throw new Error("pulse_friend_request_failed");
  // Only Shia is a member while pending; recipient joins on accept, so a
  // pending outbound request never opens a DM by itself.
  const mem=await db.from("nbl_social_thread_members").upsert(
    [{thread_id:String(made.data.id),clerk_user_id:SHIA_ID,member_role:"member"}],
    {onConflict:"thread_id,clerk_user_id"});
  if(mem.error)throw new Error("pulse_friend_request_failed");
  return true;
}
// Exact Jamel-approved welcome DM for an approved outbound candidate.
// Fires only on an accepted friendship (acceptance is the trigger), sends
// the approved text verbatim from Shia exactly once: an existing exact
// message or a sent/sending claim in thread metadata blocks any duplicate,
// and a failed send is recorded for the Founder retry action.
async function maybeSendShiaWelcome(residentId:string){
  const profile=await db.from("nbl_account_profiles").select("username")
    .eq("clerk_user_id",residentId).maybeSingle();
  const approved=SHIA_FRIEND_POLICY.approved.find(
    (c)=>c.welcome&&handleInput(c.handle)===handleInput(profile.data?.username||""));
  if(!approved?.welcome)return null;
  const welcome=approved.welcome;
  let t:any=await shiaThread(residentId);
  if(!t||t.metadata?.shiaFriend!=="accepted")return null;
  if(t.metadata?.shiaWelcome?.status==="sent")return t.metadata.shiaWelcome;
  const record=async(recordValue:any)=>{
    const fresh:any=await shiaThread(residentId);
    if(!fresh)return recordValue;
    const meta={...(fresh.metadata||{}),shiaWelcome:recordValue,
      shiaFriendLog:[...((fresh.metadata||{}).shiaFriendLog||[]),
        {event:"welcome_"+recordValue.status,by:SHIA_ID,
         approvalRef:welcome.approvalRef,
         messageId:recordValue.messageId||null,at:recordValue.at}]};
    await db.from("nbl_social_threads")
      .update({metadata:meta,updated_at:recordValue.at}).eq("id",fresh.id);
    return recordValue;
  };
  const existing=await db.from("nbl_social_messages").select("id,created_at")
    .eq("thread_id",t.id).eq("sender_user_id",SHIA_ID)
    .eq("body",welcome.text).limit(1);
  if(existing.data?.length){
    return await record({status:"sent",approvalRef:welcome.approvalRef,
      messageId:String(existing.data[0].id),
      at:String(existing.data[0].created_at||new Date().toISOString())});
  }
  // Claim the one send atomically: only a thread with no welcome record, a
  // failed record, or a stale sending claim (>5 min, sender died) can be
  // claimed, so acceptance + Founder retry can never double-send.
  const stamp=new Date().toISOString();
  const claim={status:"sending",approvalRef:welcome.approvalRef,claimedAt:stamp,at:stamp};
  const claimMeta={...(t.metadata||{}),shiaWelcome:claim};
  let claimed=await db.from("nbl_social_threads")
    .update({metadata:claimMeta,updated_at:stamp}).eq("id",t.id)
    .eq("metadata->>shiaFriend","accepted")
    .is("metadata->shiaWelcome",null).select("id").maybeSingle();
  if(!claimed.data&&t.metadata?.shiaWelcome?.status==="failed"){
    claimed=await db.from("nbl_social_threads")
      .update({metadata:claimMeta,updated_at:stamp}).eq("id",t.id)
      .eq("metadata->>shiaFriend","accepted")
      .eq("metadata->shiaWelcome->>status","failed").select("id").maybeSingle();
  }
  if(!claimed.data&&t.metadata?.shiaWelcome?.status==="sending"){
    const claimedAt=Date.parse(String(t.metadata.shiaWelcome.claimedAt||""));
    if(Number.isFinite(claimedAt)&&Date.now()-claimedAt>5*60*1000){
      claimed=await db.from("nbl_social_threads")
        .update({metadata:claimMeta,updated_at:stamp}).eq("id",t.id)
        .eq("metadata->>shiaFriend","accepted")
        .eq("metadata->shiaWelcome->>claimedAt",String(t.metadata.shiaWelcome.claimedAt))
        .select("id").maybeSingle();
    }
  }
  if(claimed.error)throw new Error("shia_welcome_claim_failed");
  if(!claimed.data){
    t=await shiaThread(residentId);
    return t?.metadata?.shiaWelcome||null;
  }
  try{
    const msg=await sendMessage({userId:SHIA_ID,role:"ordinary"},
      String(t.id),welcome.text,null,"artist");
    return await record({status:"sent",approvalRef:welcome.approvalRef,
      messageId:String(msg.id),at:new Date().toISOString()});
  }catch(e:any){
    await record({status:"failed",approvalRef:welcome.approvalRef,
      reason:String(e?.message||"message_send_failed"),
      at:new Date().toISOString()});
    throw e;
  }
}
async function shiaAccept(requesterId:string,expectedRequester?:string){
  const t:any=await shiaThread(requesterId);
  if(!t||t.metadata?.shiaFriend!=="pending")return false;
  if(expectedRequester&&String(t.metadata.requestedBy||"")!==expectedRequester)return false;
  const stamp=new Date().toISOString();
  const meta={...(t.metadata||{}),shiaFriend:"accepted",acceptedAt:stamp,
    shiaFriendLog:[...((t.metadata||{}).shiaFriendLog||[]),
      {event:"accepted",by:expectedRequester===SHIA_ID?requesterId:SHIA_ID,at:stamp}]};
  // Atomic pending -> accepted claim: a double accept cannot re-trigger.
  const up=await db.from("nbl_social_threads")
    .update({metadata:meta,updated_at:stamp}).eq("id",t.id)
    .eq("metadata->>shiaFriend","pending").select("id").maybeSingle();
  if(up.error)throw new Error("pulse_accept_failed");
  if(!up.data)return false;
  const mem=await db.from("nbl_social_thread_members").upsert([
    {thread_id:t.id,clerk_user_id:requesterId,member_role:"member"},
    {thread_id:t.id,clerk_user_id:SHIA_ID,member_role:"member"}
  ],{onConflict:"thread_id,clerk_user_id"});
  if(mem.error)throw new Error("pulse_accept_failed");
  // Acceptance of Shia's approved outbound request is the trigger for her
  // exact Jamel-approved welcome DM. A welcome failure never undoes the
  // acceptance; it is recorded on the thread for Founder retry/report.
  if(expectedRequester===SHIA_ID){
    try{await maybeSendShiaWelcome(requesterId);}catch{/* recorded on thread */}
  }
  return true;
}
async function shiaRemove(requesterId:string,onlyPending:boolean){
  const t:any=await shiaThread(requesterId);
  const status=t?.metadata?.shiaFriend;
  if(!t||(onlyPending?status!=="pending":(status!=="pending"&&status!=="accepted")))return false;
  const stamp=new Date().toISOString();
  const meta={...(t.metadata||{})};
  const wasOutbound=String(meta.requestedBy||"")===SHIA_ID;
  delete meta.shiaFriend;delete meta.requestedBy;delete meta.friendRequestedAt;delete meta.acceptedAt;
  // Preserve DM history and the audit log. A declined/removed Shia outbound
  // pair is never chased with another request.
  if(wasOutbound||status==="accepted")meta.shiaFriendDoNotRequest=true;
  meta.shiaFriendLog=[...(meta.shiaFriendLog||[]),
    {event:onlyPending?"declined":"removed",at:stamp}];
  const up=await db.from("nbl_social_threads").update({metadata:meta,updated_at:stamp}).eq("id",t.id);
  if(up.error)throw new Error("pulse_remove_failed");
  return true;
}
// Ordinary friendships use the same direct-thread metadata record as Shia
// (pulseFriend pending -> accepted, requestedBy = who asked) because
// nbl_pulse_friend_requests grants service_role nothing in production until
// the owner applies the grant migration. The table stays a read fallback
// for any rows written before/without metadata; its grant error is ignored.
async function directThread(a:string,b:string){
  const r=await db.from("nbl_social_threads").select("id,metadata,created_at")
    .eq("direct_key",directKey(a,b)).maybeSingle();
  if(r.error)throw new Error("pulse_friend_query_failed");
  return r.data||null;
}
async function pulsePair(a:string,b:string){
  if(a===SHIA_ID||b===SHIA_ID)return shiaPair(a===SHIA_ID?b:a);
  const t:any=await directThread(a,b);
  const status=t?.metadata?.pulseFriend;
  if(t&&(status==="pending"||status==="accepted")){
    const requester=String(t.metadata.requestedBy||a);
    return {requester_id:requester,recipient_id:requester===a?b:a,status,
      threadId:String(t.id),created_at:t.created_at||null,source:"thread"};
  }
  const fa=friendRowId(a),fb=friendRowId(b);
  const [ab,ba]=await Promise.all([
    db.from(PULSE_FRIENDS).select("requester_id,recipient_id,status").eq("requester_id",fa).eq("recipient_id",fb).maybeSingle(),
    db.from(PULSE_FRIENDS).select("requester_id,recipient_id,status").eq("requester_id",fb).eq("recipient_id",fa).maybeSingle()
  ]);
  if(ab.error||ba.error)return null;
  const row=ab.data||ba.data||null;
  return row?{...row,source:"table"}:null;
}
async function pulseRequest(me:{userId:string;role:string},target:string){
  const existing:any=await directThread(me.userId,target);
  const stamp=new Date().toISOString();
  if(existing){
    const meta={...(existing.metadata||{}),kind:"direct",pulseFriend:"pending",
      requestedBy:me.userId,friendRequestedAt:stamp,directKey:directKey(me.userId,target)};
    const up=await db.from("nbl_social_threads").update({metadata:meta,updated_at:stamp}).eq("id",existing.id);
    if(up.error)throw new Error("pulse_friend_request_failed");
    return String(existing.id);
  }
  const made=await db.from("nbl_social_threads").insert({
    thread_type:"direct",direct_key:directKey(me.userId,target),created_by:me.userId,
    metadata:{kind:"direct",pulseFriend:"pending",requestedBy:me.userId,friendRequestedAt:stamp,directKey:directKey(me.userId,target)}
  }).select("id").single();
  if(made.error)throw new Error("pulse_friend_request_failed");
  const id=String(made.data.id);
  // Only the requester is a member while pending; the recipient joins on
  // accept, so a pending request never opens a DM by itself.
  const mem=await db.from("nbl_social_thread_members").upsert(
    [{thread_id:id,clerk_user_id:me.userId,member_role:me.role==="founder"?"official":"member"}],
    {onConflict:"thread_id,clerk_user_id"});
  if(mem.error)throw new Error("pulse_friend_request_failed");
  return id;
}
async function pulseAccept(me:{userId:string;role:string},target:string){
  const t:any=await directThread(me.userId,target);
  if(!t||t.metadata?.pulseFriend!=="pending"||String(t.metadata.requestedBy||"")!==target)return false;
  const meta={...(t.metadata||{}),pulseFriend:"accepted",acceptedAt:new Date().toISOString()};
  const up=await db.from("nbl_social_threads").update({metadata:meta,updated_at:new Date().toISOString()}).eq("id",t.id);
  if(up.error)throw new Error("pulse_accept_failed");
  const mem=await db.from("nbl_social_thread_members").upsert([
    {thread_id:t.id,clerk_user_id:target,member_role:"member"},
    {thread_id:t.id,clerk_user_id:me.userId,member_role:me.role==="founder"?"official":"member"}
  ],{onConflict:"thread_id,clerk_user_id"});
  if(mem.error)throw new Error("pulse_accept_failed");
  return true;
}
async function pulseClearFriend(a:string,b:string){
  const t:any=await directThread(a,b);
  if(!t)return false;
  const meta={...(t.metadata||{})};
  delete meta.pulseFriend;delete meta.requestedBy;delete meta.friendRequestedAt;delete meta.acceptedAt;
  const up=await db.from("nbl_social_threads").update({metadata:meta,updated_at:new Date().toISOString()}).eq("id",t.id);
  if(up.error)throw new Error("pulse_remove_failed");
  return true;
}
async function pulseTarget(me:{userId:string;role:string},target:string){
  if(target===SHIA_ID){
    if(await pulseBlocked(me.userId,target))throw new Error("blocked");
    return;
  }
  if(!/^user_[A-Za-z0-9_-]+$/.test(target)||target===me.userId)throw new Error("invalid_friend_target");
  if(await pulseBlocked(me.userId,target))throw new Error("blocked");
  const [tu,mu,r]=await Promise.all([
    universityAccess(target),universityAccess(me.userId),
    db.from("nbl_chat_usage_accounts").select("role").eq("clerk_user_id",target).maybeSingle()
  ]);
  if(tu.allowed&&!mu.allowed&&me.role!=="founder"&&String(r.data?.role||"")!=="founder")
    throw new Error("user_not_found");
}
async function pulseFriendList(me:{userId:string;role:string}){
  const [sent,incoming]=await Promise.all([
    db.from(PULSE_FRIENDS).select("requester_id,recipient_id,status").eq("requester_id",me.userId).limit(100),
    db.from(PULSE_FRIENDS).select("requester_id,recipient_id,status").eq("recipient_id",me.userId).limit(100)
  ]);
  // Table grants are missing in production (see shiaThread note); a
  // grant failure must not hide Shia or 500 the whole friends list.
  const connections=[];
  for(const pair of [...(sent.data||[]),...(incoming.data||[])]){
    const target=friendResidentId(pair.requester_id===me.userId?pair.recipient_id:pair.requester_id);
    if(await pulseBlocked(me.userId,target))continue;
    try{await pulseTarget(me,target);}catch{continue;}
    const card=await userCard(target);
    if(!card?.handle)continue;
    connections.push({_id:target,handle:card.handle,verified:Boolean(card.verified),
      direction:pair.status==="accepted"?"friends":pair.recipient_id===me.userId?"incoming":"outgoing",avatarUrl:card.avatarUrl});
  }
  // Metadata friendships: my direct threads carrying pulseFriend state.
  const mine=await db.from("nbl_social_thread_members").select("thread_id")
    .eq("clerk_user_id",me.userId).limit(200);
  const myIds=(mine.data||[]).map((x:any)=>String(x.thread_id));
  if(myIds.length){
    const rows=await db.from("nbl_social_threads").select("id,metadata")
      .in("id",myIds).eq("thread_type","direct").limit(200);
    for(const row of rows.data||[]){
      const meta=(row as any).metadata||{};
      if(meta.pulseFriend!=="pending"&&meta.pulseFriend!=="accepted")continue;
      const ms=await db.from("nbl_social_thread_members").select("clerk_user_id").eq("thread_id",(row as any).id);
      let other=(ms.data||[]).map((x:any)=>String(x.clerk_user_id)).find((id:string)=>id!==me.userId);
      // Pending outgoing: recipient is not a member yet; recover from key.
      if(!other){
        const key=String(meta.directKey||"");
        other=key.split(":").find((id:string)=>id&&id!==me.userId)||"";
      }
      if(!other||other===SHIA_ID)continue;
      if(connections.some((c:any)=>c._id===other))continue;
      if(await pulseBlocked(me.userId,other))continue;
      try{await pulseTarget(me,other);}catch{continue;}
      const card=await userCard(other);
      if(!card?.handle)continue;
      connections.push({_id:other,handle:card.handle,verified:Boolean(card.verified),
        direction:meta.pulseFriend==="accepted"?"friends":
          String(meta.requestedBy||"")===me.userId?"outgoing":"incoming",avatarUrl:card.avatarUrl});
    }
  }
  // Discover first-time incoming requests without creating DM membership.
  // The authenticated viewer is the only identity used in the two bounded
  // lookups. Escape literal underscores in LIKE and recheck the exact pair
  // before resolving any card or returning a relationship to the browser.
  if(/^user_[A-Za-z0-9_-]+$/.test(me.userId)){
    const viewer=me.userId.replaceAll("_","\\_");
    const query=(pattern:string)=>db.from("nbl_social_threads").select("metadata,direct_key")
      .eq("thread_type","direct").eq("metadata->>pulseFriend","pending")
      .neq("metadata->>requestedBy",me.userId).like("direct_key",pattern).limit(100);
    const [prefix,suffix]=await Promise.all([query(viewer+":%"),query("%:"+viewer)]);
    for(const row of [...(prefix.data||[]),...(suffix.data||[])]){
      const meta=(row as any).metadata||{};
      const requester=String(meta.requestedBy||"");
      const key=String((row as any).direct_key||"");
      if(meta.pulseFriend!=="pending"||requester===me.userId||requester===SHIA_ID||
        !/^user_[A-Za-z0-9_-]+$/.test(requester)||key!==directKey(me.userId,requester))continue;
      if(connections.some((c:any)=>c._id===requester))continue;
      if(await pulseBlocked(me.userId,requester))continue;
      try{await pulseTarget(me,requester);}catch{continue;}
      const card=await userCard(requester);
      if(!card?.handle)continue;
      connections.push({_id:requester,handle:card.handle,verified:Boolean(card.verified),
        direction:"incoming",avatarUrl:card.avatarUrl});
    }
  }
  for(const c of connections)delete (c as any)._id;
  const sp=await shiaPair(me.userId);
  if(sp&&!(await pulseBlocked(me.userId,SHIA_ID))){
    const card=await userCard(SHIA_ID);
    connections.push({handle:card.handle,verified:true,verifiedKind:"official",
      direction:sp.status==="accepted"?"friends":sp.requester_id===SHIA_ID?"incoming":"outgoing",avatarUrl:card.avatarUrl});
  }
  return connections;
}

async function member(threadId:string,userId:string){
  const r=await db.from("nbl_social_thread_members").select("member_role,muted").eq("thread_id",threadId).eq("clerk_user_id",userId).maybeSingle();
  return r.data||null;
}
async function thread(threadId:string){
  const r=await db.from("nbl_social_threads").select("id,thread_type,title,course_code,room_key,direct_key,created_by,metadata,created_at,updated_at").eq("id",threadId).maybeSingle();
  return r.data||null;
}
async function blockedEither(a:string,b:string){
  const r=await db.from("nbl_social_blocks").select("blocker_user_id,blocked_user_id")
    .or(`and(blocker_user_id.eq.${a},blocked_user_id.eq.${b}),and(blocker_user_id.eq.${b},blocked_user_id.eq.${a})`).limit(1);
  return Boolean(r.data?.length);
}
async function messageView(row:any){
  const sender=await userCard(String(row.sender_user_id||""));
  return {
    id:row.id,threadId:row.thread_id,body:row.deleted_at?"Message removed.":row.body,
    sender,officialRole:row.official_role||null,replyTo:row.reply_to||null,
    createdAt:row.created_at,editedAt:row.edited_at||null,deleted:Boolean(row.deleted_at)
  };
}


// LOCKE's established University entitlement is the sole source of student status.
// Regular Messenger is free; nonstudents cannot contact students through direct messages.
async function mayContactStudent(senderId:string,recipientId:string){
  const recipient=await universityAccess(recipientId);
  if(!recipient.allowed)return true;
  // The verified Founder is the public first member of NBL Messenger.
  // Allow ordinary members to message that account without granting access
  // to other enrolled students or protected University conversations.
  const targetRole=await db.from("nbl_chat_usage_accounts")
    .select("role").eq("clerk_user_id",recipientId).maybeSingle();
  if(targetRole.data?.role==="founder")return true;
  const sender=await universityAccess(senderId);
  return sender.allowed;
}

async function ensureDirect(me:any,targetId:string){
  if(!(await mayContactStudent(me.userId,targetId)))throw new Error("student_contact_restricted");
  if(targetId===me.userId)throw new Error("self_dm");
  if(await blockedEither(me.userId,targetId))throw new Error("blocked");
  const key=directKey(me.userId,targetId);
  let found=await db.from("nbl_social_threads").select("id").eq("direct_key",key).maybeSingle();
  let id=found.data?.id?String(found.data.id):"";
  if(!id){
    const made=await db.from("nbl_social_threads").insert({
      thread_type:"direct",direct_key:key,created_by:me.userId,metadata:{kind:"direct"}
    }).select("id").single();
    if(made.error){
      found=await db.from("nbl_social_threads").select("id").eq("direct_key",key).maybeSingle();
      id=String(found.data?.id||"");
    }else id=String(made.data.id);
  }
  if(!id)throw new Error("thread_create_failed");
  const rows=[
    {thread_id:id,clerk_user_id:me.userId,member_role:me.role==="founder"?"official":"member"},
    {thread_id:id,clerk_user_id:targetId,member_role:"member"}
  ];
  const up=await db.from("nbl_social_thread_members").upsert(rows,{onConflict:"thread_id,clerk_user_id"});
  if(up.error)throw new Error("thread_member_failed");
  return id;
}
async function ensureRoom(me:any,type:string,courseCode:string,title:string){
  const access=await universityAccess(me.userId);
  if(!access.allowed)throw new Error("university_required");
  const normalized=type==="study_hall"?"study_hall":type==="semester"?"semester":"class";
  const key=normalized+":"+(courseCode||access.sequence||"foundation").toLowerCase().replace(/\s+/g,"-");
  let found=await db.from("nbl_social_threads").select("id").eq("room_key",key).maybeSingle();
  let id=String(found.data?.id||"");
  if(!id){
    const made=await db.from("nbl_social_threads").insert({
      thread_type:normalized,title:title||(
        normalized==="study_hall"?(courseCode?courseCode+" Study Hall":"NBLU Study Hall"):
        normalized==="semester"?"Semester Chat":"Class Chat"
      ),
      course_code:courseCode||null,room_key:key,created_by:me.userId,
      metadata:{sequence:access.sequence}
    }).select("id").single();
    if(made.error){
      found=await db.from("nbl_social_threads").select("id").eq("room_key",key).maybeSingle();
      id=String(found.data?.id||"");
    }else id=String(made.data.id);
  }
  if(!id)throw new Error("room_create_failed");
  const up=await db.from("nbl_social_thread_members").upsert({
    thread_id:id,clerk_user_id:me.userId,member_role:"member"
  },{onConflict:"thread_id,clerk_user_id"});
  if(up.error)throw new Error("room_join_failed");
  return id;
}
async function sendMessage(me:any,threadId:string,body:string,replyTo:string|null=null,officialRole:string|null=null){
  if(me.role!=="founder" && unsafeSocialMediaReason(body))throw new Error("media_sharing_unavailable");
  const membership=await member(threadId,me.userId);
  if(!membership)throw new Error("thread_access_denied");
  const t=await thread(threadId);
  if(!t)throw new Error("thread_not_found");
  if(["study_hall","class","semester"].includes(t.thread_type)&&!(await universityAccess(me.userId)).allowed)throw new Error("university_required");
  if(t.thread_type==="study_hall"&&await assessmentLocked(me.userId))throw new Error("assessment_help_locked");
  if(t.thread_type==="direct"){
    const members=await db.from("nbl_social_thread_members").select("clerk_user_id").eq("thread_id",threadId);
    const other=(members.data||[]).map((x:any)=>String(x.clerk_user_id)).find((x:string)=>x!==me.userId);
    if(other&&!(await mayContactStudent(me.userId,other)))throw new Error("student_contact_restricted");
    if(other&&await blockedEither(me.userId,other))throw new Error("blocked");
  }
  const role=me.role==="founder"?"founder":officialRole;
  const inserted=await db.from("nbl_social_messages").insert({
    thread_id:threadId,sender_user_id:me.userId,body,official_role:role||null,reply_to:replyTo||null
  }).select("*").single();
  if(inserted.error)throw new Error("message_send_failed");
  await db.from("nbl_social_threads").update({updated_at:new Date().toISOString()}).eq("id",threadId);
  // Use the EXISTING NBL Messenger message pipeline. Phone push is a separate
  // best-effort notification, never a prerequisite for saving/sending a DM.
  // No message text, recipient ID, credentials, or browser-supplied URL travels
  // in this request. The push worker rechecks recipient membership and mute.
  if(t.thread_type==="direct"&&SERVICE){
    const delivery=fetch(BASE+"/functions/v1/nbl-messenger-push",{
      method:"POST",
      headers:{"content-type":"application/json",authorization:"Bearer "+SERVICE},
      body:JSON.stringify({action:"deliver",messageId:String(inserted.data.id)}),
      signal:AbortSignal.timeout(8000)
    }).then(()=>{}).catch(()=>{});
    if(typeof EdgeRuntime!=="undefined"&&typeof EdgeRuntime.waitUntil==="function"){
      EdgeRuntime.waitUntil(delivery);
    }else await delivery;
  }
  return await messageView(inserted.data);
}

async function greyEscalation(req:Request,me:any,caseId:string){
  if(await assessmentLocked(me.userId))throw new Error("assessment_help_locked");
  const c=await db.from("university_help_cases")
    .select("id,thread_id,asker_user_id,course_code,question_message_id,status")
    .eq("id",caseId).maybeSingle();
  if(!c.data)throw new Error("help_case_not_found");
  if(String(c.data.asker_user_id)!==me.userId)throw new Error("asker_required");
  if(String(c.data.status)!=="open")throw new Error("help_case_not_open");
  const q=await db.from("nbl_social_messages").select("body").eq("id",c.data.question_message_id).maybeSingle();
  const question=clean(q.data?.body,3500);
  if(!question)throw new Error("help_question_missing");

  const response=await fetch(BASE+"/functions/v1/nbl-foundation-runtime",{
    method:"POST",
    headers:{"content-type":"application/json","authorization":"Bearer "+me.token},
    body:JSON.stringify({
      action:"grey",courseCode:String(c.data.course_code||""),messages:[{role:"user",content:question}]
    })
  });
  const payload=await response.json().catch(()=>({}));
  if(!response.ok)throw new Error(payload?.message||"grey_escalation_failed");
  const answer=clean(payload?.message,8000);
  if(!answer)throw new Error("grey_escalation_empty");

  const posted=await db.from("nbl_social_messages").insert({
    thread_id:c.data.thread_id,sender_user_id:"nbl:grey",body:answer,official_role:"grey",
    reply_to:c.data.question_message_id,metadata:{helpCaseId:caseId,route:"study_hall_escalation"}
  }).select("*").single();
  if(posted.error)throw new Error("grey_message_record_failed");

  await db.from("university_help_cases").update({
    status:"escalated",escalated_at:new Date().toISOString(),updated_at:new Date().toISOString()
  }).eq("id",caseId).eq("asker_user_id",me.userId).eq("status","open");
  return await messageView(posted.data);
}

Deno.serve(async(req:Request)=>{
  if(req.method==="OPTIONS")return new Response(null,{status:204,headers:headers(req)});
  if(req.method!=="POST")return json(req,{ok:false,reason:"method_not_allowed"},405);
  const o=origin(req);if(o&&!ALLOWED.has(o))return json(req,{ok:false,reason:"origin_not_allowed"},403);
  const me=await actor(req);if(!me)return json(req,{ok:false,reason:"sign_in_required"},401);

  let body:any={};try{body=await req.json();}catch{return json(req,{ok:false,reason:"invalid_json"},400);}
  const action=clean(body?.action,50).toLowerCase();

  try{

    // NBL member controls their own public avatar via existing signed-in account.
    if(action==="profile_photo"){
      const raw=body?.avatarUrl;
      const image=raw===null?null:publicAvatar(raw);
      if(raw!==null&&!image)return json(req,{ok:false,reason:"invalid_profile_photo"},400);
      const saved=await db.from("nbl_account_profiles").upsert({
        clerk_user_id:me.canonicalUserId||me.userId,avatar_url:image,updated_at:new Date().toISOString()
      },{onConflict:"clerk_user_id"}).select("avatar_url").single();
      if(saved.error)return json(req,{ok:false,reason:"profile_photo_unavailable"},503);
      return json(req,{ok:true,avatarUrl:publicAvatar(saved.data?.avatar_url)});
    }
    // NBL Pulse public author lookup: no private profile fields.
    if(action==="social_profile"){
      let id=clean(body?.userId,90);
      if(!id&&body?.handle)id=await resolveHandle(body.handle)||"";
      if(id!==SHIA_ID&&!/^user_[A-Za-z0-9_-]+$/.test(id))
        return json(req,{ok:false,reason:"profile_not_found"},404);
      if(await pulseBlocked(me.userId,id))
        return json(req,{ok:false,reason:"profile_not_found"},404);
      try{await pulseTarget(me,id);}catch{return json(req,{ok:false,reason:"profile_not_found"},404);}
      const card:any=await userCard(id);
      if(!card?.handle)return json(req,{ok:false,reason:"profile_not_found"},404);
      const pair=id===me.userId?null:await pulsePair(me.userId,id);
      return json(req,{ok:true,profile:{handle:card.handle,displayName:card.displayName||null,
        bio:card.bio||null,avatarUrl:card.avatarUrl,verified:Boolean(card.verified),verifiedKind:card.verifiedKind||null,
        officialRole:card.officialRole||null,
        friendState:pair?(pair.status==="accepted"?"friends":
          pair.recipient_id===me.userId?"incoming":"outgoing"):null}});
    }
    // Founder operator queue for Shia's inbound requests. Acceptance is the
    // Founder's reviewed decision; outbound is approved-list only below.
    if(action==="shia_friend_requests"){
      if(me.role!=="founder")return json(req,{ok:false,reason:"founder_only"},403);
      const incoming=await db.from("nbl_social_threads")
        .select("id,metadata,created_at")
        .eq("metadata->>shiaFriend","pending").limit(100);
      if(incoming.error)throw new Error("pulse_friends_unavailable");
      const requests=[];
      for(const row of incoming.data||[]){
        const requesterId=String((row as any).metadata?.requestedBy||"");
        if(!requesterId||requesterId===SHIA_ID||await pulseBlocked(requesterId,SHIA_ID))continue;
        const card=await userCard(requesterId);
        if(card?.handle)requests.push({handle:card.handle,verified:Boolean(card.verified),
          avatarUrl:card.avatarUrl,createdAt:(row as any).created_at||null});
      }
      return json(req,{ok:true,requests});
    }
    // Founder-only control data: approved candidates not yet requested,
    // with lane/reason/approvalRef and live pair state. Signed-out callers
    // never reach here (401 above); non-Founders get founder_only and the
    // My Pulse control stays hidden.
    if(action==="shia_friend_approved"){
      if(me.role!=="founder")return json(req,{ok:false,reason:"founder_only"},403);
      const candidates=[];
      for(const approved of SHIA_FRIEND_POLICY.approved){
        let state="not_requested";
        const target=await resolveHandle(approved.handle);
        if(!target||target===SHIA_ID)state="not_found";
        else if(await pulseBlocked(target,SHIA_ID))state="blocked";
        else{
          const pair=await shiaPair(target);
          if(pair)state=pair.status==="accepted"?"friends":
            pair.requester_id===SHIA_ID?"outgoing":"incoming";
          else{
            const t:any=await shiaThread(target);
            if(t?.metadata?.shiaFriendDoNotRequest)state="do_not_request";
          }
        }
        const {welcome,...candidate}=approved;
        let welcomeState=welcome?"approved_pending_acceptance":"none";
        if(welcome&&target&&target!==SHIA_ID){
          const t:any=await shiaThread(target);
          const w=t?.metadata?.shiaWelcome;
          if(w?.status==="sent")welcomeState="sent";
          else if(w?.status==="failed")welcomeState="failed";
          else if(w?.status==="sending")welcomeState="sending";
          else if(state==="friends")welcomeState="approved_not_sent";
        }
        candidates.push({...candidate,state,welcomeState,
          welcomeApprovalRef:welcome?.approvalRef||null});
      }
      return json(req,{ok:true,candidates});
    }
    if(action==="shia_friend_request"){
      if(me.role!=="founder")return json(req,{ok:false,reason:"founder_only"},403);
      const handle=handleInput(body?.handle);
      const lane=clean(body?.lane,40),reason=clean(body?.reason,240),approvalRef=clean(body?.approvalRef,120);
      const approved=SHIA_FRIEND_POLICY.approved.find(
        (c)=>handleInput(c.handle)===handle);
      if(!approved)
        return json(req,{ok:false,reason:"shia_candidate_not_approved",
          message:"Shia may only request exact Jamel-approved candidates."},403);
      if(lane!==approved.lane||reason!==approved.reason||approvalRef!==approved.approvalRef)
        return json(req,{ok:false,reason:"shia_approval_record_required"},400);
      const target=await resolveHandle(handle);
      if(!target||target===SHIA_ID)return json(req,{ok:false,reason:"user_not_found"},404);
      if(await pulseBlocked(target,SHIA_ID))return json(req,{ok:false,reason:"blocked"},403);
      const pair=await shiaPair(target);
      if(pair)return json(req,{ok:true,state:pair.status==="accepted"?"friends":
        pair.requester_id===SHIA_ID?"outgoing":"incoming"});
      const since=Date.now()-24*60*60*1000;
      const recent=await db.from("nbl_social_threads").select("metadata")
        .eq("metadata->>requestedBy",SHIA_ID).limit(200);
      const todays=(recent.data||[]).filter((r:any)=>{
        const at=Date.parse(String(r.metadata?.friendRequestedAt||""));
        return Number.isFinite(at)&&at>=since;
      }).length;
      if(todays>=SHIA_FRIEND_POLICY.dailyCap)
        return json(req,{ok:false,reason:"shia_friend_request_daily_limit"},429);
      if(!(await shiaOutboundRequest(target,{lane,reason,approvalRef})))
        return json(req,{ok:false,reason:"shia_do_not_chase"},403);
      return json(req,{ok:true,state:"outgoing"});
    }
    // Founder-only retry/report for an exact approved welcome DM. Sends
    // nothing while the request is pending; after acceptance it is the
    // idempotent maybeSendShiaWelcome path, so it can never duplicate.
    if(action==="shia_welcome_send"){
      if(me.role!=="founder")return json(req,{ok:false,reason:"founder_only"},403);
      const target=await resolveHandle(body?.handle);
      if(!target||target===SHIA_ID)return json(req,{ok:false,reason:"user_not_found"},404);
      const pair=await shiaPair(target);
      if(pair?.status!=="accepted")
        return json(req,{ok:false,reason:"shia_welcome_not_accepted",
          state:pair?"outgoing":"not_requested"},403);
      const welcome=await maybeSendShiaWelcome(target);
      if(!welcome)return json(req,{ok:false,reason:"shia_welcome_not_approved"},403);
      return json(req,{ok:welcome.status==="sent",welcome});
    }
    if(action==="shia_friend_accept"||action==="shia_friend_decline"){
      if(me.role!=="founder")return json(req,{ok:false,reason:"founder_only"},403);
      const requester=await resolveHandle(body?.handle);
      if(!requester||requester===SHIA_ID)return json(req,{ok:false,reason:"user_not_found"},404);
      if(await pulseBlocked(requester,SHIA_ID))return json(req,{ok:false,reason:"blocked"},403);
      if(action==="shia_friend_accept"){
        if(!(await shiaAccept(requester,requester)))
          return json(req,{ok:false,reason:"friend_not_pending"},403);
        return json(req,{ok:true,state:"friends"});
      }
      if(!(await shiaRemove(requester,true)))
        return json(req,{ok:false,reason:"friend_not_pending"},403);
      return json(req,{ok:true,state:"declined"});
    }
    if(action==="friends_list")return json(req,{ok:true,connections:await pulseFriendList(me)});
    if(["friend_request","friend_accept","friend_decline","friend_remove"].includes(action)){
      const target=await resolveHandle(body?.handle);
      if(!target)return json(req,{ok:false,reason:"user_not_found"},404);
      try{await pulseTarget(me,target);}catch(e:any){
        return json(req,{ok:false,reason:e.message||"invalid_friend_target"},403);
      }
      const pair=await pulsePair(me.userId,target);
      if(action==="friend_request"){
        if(me.userId===SHIA_ID)return json(req,{ok:false,reason:"shia_approved_list_only",
          message:"Shia outbound requests require the Founder-approved candidate list."},403);
        if(pair)return json(req,{ok:true,state:pair.status==="accepted"?"friends":
          pair.recipient_id===friendRowId(me.userId)?"incoming":"outgoing"});
        if(target===SHIA_ID){
          await shiaRequest(me);
          return json(req,{ok:true,state:"outgoing"});
        }
        const since=Date.now()-24*60*60*1000;
        const recent=await db.from("nbl_social_threads").select("metadata")
          .eq("metadata->>requestedBy",me.userId).limit(200);
        const todays=(recent.data||[]).filter((r:any)=>{
          const at=Date.parse(String(r.metadata?.friendRequestedAt||""));
          return Number.isFinite(at)&&at>=since;
        }).length;
        if(todays>=20)return json(req,{ok:false,reason:"friend_request_daily_limit"},429);
        await pulseRequest(me,target);
        return json(req,{ok:true,state:"outgoing"});
      }
      if(!pair)return json(req,{ok:false,reason:"friend_not_found"},404);
      if(action==="friend_accept"){
        if(pair.status!=="pending"||pair.recipient_id!==me.userId)
          return json(req,{ok:false,reason:"friend_not_pending"},403);
        if(pair.source==="shia"){
          if(!(await shiaAccept(me.userId,SHIA_ID)))throw new Error("pulse_accept_failed");
        }else if(pair.source==="thread"){
          if(!(await pulseAccept(me,target)))throw new Error("pulse_accept_failed");
        }else{
          const changed=await db.from(PULSE_FRIENDS).update({status:"accepted",updated_at:new Date().toISOString()})
            .eq("requester_id",friendRowId(target)).eq("recipient_id",friendRowId(me.userId)).eq("status","pending")
            .select("status").maybeSingle();
          if(changed.error||!changed.data)throw new Error("pulse_accept_failed");
        }
        return json(req,{ok:true,state:"friends"});
      }
      if(action==="friend_decline"&&(pair.status!=="pending"||pair.recipient_id!==me.userId))
        return json(req,{ok:false,reason:"friend_not_pending"},403);
      if(action==="friend_remove"&&pair.status!=="accepted")
        return json(req,{ok:false,reason:"friend_not_found"},404);
      if(target===SHIA_ID){
        if(!(await shiaRemove(me.userId,false)))
          return json(req,{ok:false,reason:"friend_not_found"},404);
        return json(req,{ok:true,state:action==="friend_decline"?"declined":"removed"});
      }
      if(pair.source==="thread"){
        if(!(await pulseClearFriend(me.userId,target)))
          return json(req,{ok:false,reason:"friend_not_found"},404);
      }else{
        const removed=await db.from(PULSE_FRIENDS).delete()
          .eq("requester_id",pair.requester_id).eq("recipient_id",pair.recipient_id);
        if(removed.error)throw new Error("pulse_remove_failed");
      }
      return json(req,{ok:true,state:action==="friend_decline"?"declined":"removed"});
    }

    if(action==="me"){
      const [u,locked,profile,wallet,avatar]=await Promise.all([
        universityAccess(me.canonicalUserId||me.userId),assessmentLocked(me.canonicalUserId||me.userId),
        db.from("university_scoreboard_profiles").select("helper_mode,helper_level").eq("clerk_user_id",me.canonicalUserId||me.userId).maybeSingle(),
        db.rpc("nbl_studios_wallet_state",{p_clerk_user_id:me.canonicalUserId||me.userId}),
        db.from("nbl_account_profiles").select("avatar_url").eq("clerk_user_id",me.canonicalUserId||me.userId).maybeSingle()
      ]);
      return json(req,{ok:true,me:{
        handle:publicHandle(me.username,me.role,u.allowed),role:me.role,university:u.allowed,avatarUrl:publicAvatar(avatar.data?.avatar_url),
        assessmentHelpLocked:locked,helperMode:Boolean(profile.data?.helper_mode),
        helperLevel:profile.data?.helper_level||null,studioCredits:Number(wallet.data?.balanceCredits||0)
      }});
    }

    if(action==="find_users"){
      const q=handleInput(body?.q);
      if(q.length<2)return json(req,{ok:true,users:[]});
      const search=q;
      const profiles=await db.from("nbl_account_profiles").select("clerk_user_id,username")
        .ilike("username","%"+search+"%").limit(20);
      const ids=(profiles.data||[]).map((x:any)=>String(x.clerk_user_id));
      // Pulse profiles are public for every NBL member, including members who
      // also happen to use University. Never reveal enrollment status.
      const roles=await roleMap(ids);
      const users: Array<{handle:string|null;verified:boolean;verifiedKind?:"official";avatarUrl?:string|null;displayName?:"SHIA"}>=(profiles.data||[]).map((x:any)=>{
        const id=String(x.clerk_user_id),role=roles.get(id)||"ordinary";
        return {handle:publicHandle(clean(x.username,30)||null,role,false),verified:role==="founder"};
      }).filter((x:any)=>x.handle&&x.handle.toLowerCase().includes(q));
      for(let i=users.length-1;i>=0;i--)if(isShiaAlias(users[i].handle))users.splice(i,1);
      if(SHIA_HANDLE.toLowerCase().includes(q)||"shia".includes(q)||"sheahshia".includes(q))
        users.unshift({handle:SHIA_HANDLE,verified:true,verifiedKind:"official",avatarUrl:SHIA_AVATAR,displayName:"SHIA"});
      if("nblfounderofficial".includes(q)||"foundernbl".includes(q)||"nblfounder".includes(q)){
        const f=await db.from("nbl_chat_usage_accounts").select("clerk_user_id").eq("role","founder").limit(1).maybeSingle();
        if(f.data?.clerk_user_id&&!users.some((x:any)=>x.handle===FOUNDER_PUBLIC_HANDLE))
          users.unshift({handle:FOUNDER_PUBLIC_HANDLE,verified:true,verifiedKind:"official"});
      }
      return json(req,{ok:true,users:users.slice(0,20)});
    }

    // The NBL account is shared across the website. New members are
    // discoverable by their single public handle, never by email or Clerk ID.
    // Every registered NBL profile is public in Pulse right now.
    // A public handle/photo does NOT expose email, Clerk IDs, DMs or enrollment.
    // Preserve personal blocks; blocking is a safety control, not a private profile.
    if(action==="members_recent"){
      const offset=Number.isSafeInteger(body?.offset)&&body.offset>=0&&body.offset<=100000
        ?body.offset:0;
      const size=50;
      const recent=await db.from("nbl_account_profiles")
        .select("clerk_user_id,username,avatar_url,created_at")
        .not("username","is",null).order("created_at",{ascending:false})
        .range(offset,offset+size-1);
      if(recent.error)throw new Error("pulse_member_directory_unavailable");
      const profiles=(recent.data||[]).filter((p:any)=>clean(p.username,30).length>0);
      const ids=profiles.map((p:any)=>String(p.clerk_user_id));
      if(!ids.length)return json(req,{ok:true,users:offset===0&&!await pulseBlocked(me.userId,SHIA_ID)?
        [{handle:SHIA_HANDLE,avatarUrl:SHIA_AVATAR,verified:true,verifiedKind:"official",self:false,displayName:"SHIA",
          officialRole:"artist"}]:[],nextOffset:null});
      const [roles,outgoing,incoming]=await Promise.all([
        roleMap(ids),
        db.from("nbl_social_blocks").select("blocked_user_id")
          .eq("blocker_user_id",me.userId).in("blocked_user_id",ids),
        db.from("nbl_social_blocks").select("blocker_user_id")
          .eq("blocked_user_id",me.userId).in("blocker_user_id",ids)
      ]);
      if(outgoing.error||incoming.error)throw new Error("pulse_member_directory_unavailable");
      const blocked=new Set([
        ...(outgoing.data||[]).map((x:any)=>String(x.blocked_user_id)),
        ...(incoming.data||[]).map((x:any)=>String(x.blocker_user_id))
      ]);
      const users: Array<{handle:string|null;avatarUrl:string|null;verified:boolean;self:boolean;verifiedKind?:"official";displayName?:"SHIA";officialRole?:"artist"}>=profiles.filter((p:any)=>!blocked.has(String(p.clerk_user_id))).map((p:any)=>{
        const id=String(p.clerk_user_id),role=roles.get(id)||"ordinary";
        return {handle:publicHandle(clean(p.username,30)||null,role,false),
          avatarUrl:publicAvatar(p.avatar_url),verified:role==="founder",
          self:id===me.userId};
      }).filter((p:any)=>p.handle&&!isShiaAlias(p.handle));
      if(offset===0&&!await pulseBlocked(me.userId,SHIA_ID))
        users.unshift({handle:SHIA_HANDLE,avatarUrl:SHIA_AVATAR,verified:true,verifiedKind:"official",
          self:false,displayName:"SHIA",officialRole:"artist"});
      return json(req,{ok:true,users,
        nextOffset:(recent.data||[]).length===size?offset+size:null});
    }

    if(action==="direct"){
      const target=await resolveHandle(body?.handle);
      if(!target)return json(req,{ok:false,reason:"user_not_found"},404);
      if(target===SHIA_ID&&me.userId!==SHIA_ID){
        const pair=await pulsePair(me.userId,SHIA_ID);
        if(pair?.status!=="accepted")
          return json(req,{ok:false,reason:"shia_friend_first",
            message:"Shia only talks with accepted friends."},403);
      }
      if(me.userId===SHIA_ID){
        if(target===SHIA_ID)return json(req,{ok:false,reason:"self_dm"},403);
        const pair=await pulsePair(SHIA_ID,target);
        if(pair?.status!=="accepted")
          return json(req,{ok:false,reason:"shia_friend_first",
            message:"Shia only talks with accepted friends."},403);
      }
      const id=await ensureDirect(me,target);
      return json(req,{ok:true,threadId:id,target:await userCard(target)});
    }

    if(action==="room"){
      const type=clean(body?.type,30).toLowerCase();
      if(!["study_hall","class","semester"].includes(type))return json(req,{ok:false,reason:"invalid_room_type"},400);
      const id=await ensureRoom(me,type,course(body?.courseCode),clean(body?.title,120));
      return json(req,{ok:true,threadId:id,room:await thread(id)});
    }

    if(action==="list_threads"){
      const memberships=await db.from("nbl_social_thread_members").select("thread_id,member_role,muted,last_read_at,contact_nickname")
        .eq("clerk_user_id",me.userId).order("joined_at",{ascending:false}).limit(200);
      const ids=(memberships.data||[]).map((x:any)=>String(x.thread_id));
      if(!ids.length)return json(req,{ok:true,threads:[]});
      const threads=await db.from("nbl_social_threads")
        .select("id,thread_type,title,course_code,room_key,metadata,updated_at,created_at").in("id",ids).order("updated_at",{ascending:false});
      const membershipMap=new Map((memberships.data||[]).map((x:any)=>[String(x.thread_id),x]));
      const out=[];
      for(const row of threads.data||[]){
        if((row as any).metadata?.shiaFriend==="pending")continue;
        if((row as any).metadata?.pulseFriend==="pending"){
          const anyMsg=await db.from("nbl_social_messages").select("id")
            .eq("thread_id",row.id).limit(1);
          if(!(anyMsg.data||[]).length)continue;
        }
        let peer=null;
        if(row.thread_type==="direct"){
          const ms=await db.from("nbl_social_thread_members").select("clerk_user_id").eq("thread_id",row.id);
          const other=(ms.data||[]).map((x:any)=>String(x.clerk_user_id)).find((id:string)=>id!==me.userId);
          if(other&&!(await mayContactStudent(me.userId,other)))continue;
          if(other)peer=await userCard(other);
        }
        if(["study_hall","class","semester"].includes(row.thread_type)&&!(await universityAccess(me.userId)).allowed)continue;
        const own:any=membershipMap.get(String(row.id))||{};
        const {metadata:_meta,...safeRow}=row as any;
        out.push({...safeRow,peer,muted:Boolean(own.muted),contactNickname:clean(own.contact_nickname,48)||null,memberRole:own.member_role||"member"});
      }
      return json(req,{ok:true,threads:out});
    }

    if(action==="list_messages"){
      const threadId=uuid(body?.threadId);if(!threadId)return json(req,{ok:false,reason:"thread_required"},400);
      if(!(await member(threadId,me.userId)))return json(req,{ok:false,reason:"thread_access_denied"},403);
      const currentThread=await thread(threadId);
      if(["study_hall","class","semester"].includes(String(currentThread?.thread_type||""))&&!(await universityAccess(me.userId)).allowed)return json(req,{ok:false,reason:"university_required"},403);
      if(currentThread?.thread_type==="direct"){
        const participants=await db.from("nbl_social_thread_members").select("clerk_user_id").eq("thread_id",threadId);
        const other=(participants.data||[]).map((x:any)=>String(x.clerk_user_id)).find((id:string)=>id!==me.userId);
        if(other&&!(await mayContactStudent(me.userId,other)))return json(req,{ok:false,reason:"student_contact_restricted"},403);
      }
      const rows=await db.from("nbl_social_messages").select("*").eq("thread_id",threadId)
        .order("created_at",{ascending:false}).limit(Math.max(1,Math.min(100,Number(body?.limit)||60)));
      await db.from("nbl_social_thread_members").update({last_read_at:new Date().toISOString()})
        .eq("thread_id",threadId).eq("clerk_user_id",me.userId);
      const messages=[];for(const row of [...(rows.data||[])].reverse())messages.push(await messageView(row));
      return json(req,{ok:true,thread:await thread(threadId),messages});
    }

    if(action==="send"){
      const threadId=uuid(body?.threadId),text=clean(body?.message,8000),reply=uuid(body?.replyTo)||null;
      if(!threadId||!text)return json(req,{ok:false,reason:"thread_and_message_required"},400);
      return json(req,{ok:true,message:await sendMessage(me,threadId,text,reply)});
    }

    if(action==="ask_help"){
      const threadId=uuid(body?.threadId),text=clean(body?.question,8000);
      if(!threadId||!text)return json(req,{ok:false,reason:"thread_and_question_required"},400);
      const t=await thread(threadId);
      if(!t||t.thread_type!=="study_hall")return json(req,{ok:false,reason:"study_hall_required"},400);
      if(!(await member(threadId,me.userId)))return json(req,{ok:false,reason:"thread_access_denied"},403);
      if(await assessmentLocked(me.userId))return json(req,{ok:false,reason:"assessment_help_locked"},403);
      const msg=await sendMessage(me,threadId,text,null);
      const created=await db.from("university_help_cases").insert({
        thread_id:threadId,asker_user_id:me.userId,course_code:t.course_code||null,question_message_id:msg.id
      }).select("id,status,course_code,created_at").single();
      if(created.error)throw new Error("help_case_create_failed");
      return json(req,{ok:true,helpCase:created.data,message:msg});
    }

    if(action==="list_help_cases"){
      const threadId=uuid(body?.threadId);if(!threadId)return json(req,{ok:false,reason:"thread_required"},400);
      if(!(await member(threadId,me.userId)))return json(req,{ok:false,reason:"thread_access_denied"},403);
      const rows=await db.from("university_help_cases")
        .select("id,asker_user_id,course_code,question_message_id,status,solved_message_id,helper_user_id,awarded_points,solved_at,escalated_at,created_at")
        .eq("thread_id",threadId).order("created_at",{ascending:false}).limit(100);
      const cases=[];
      for(const row of rows.data||[]){
        cases.push({
          id:row.id,courseCode:row.course_code||null,questionMessageId:row.question_message_id,
          status:row.status,solvedMessageId:row.solved_message_id||null,
          isYours:String(row.asker_user_id)===me.userId,
          helper:row.helper_user_id?await userCard(String(row.helper_user_id)):null,
          pointsAwarded:Number(row.awarded_points||0),solvedAt:row.solved_at||null,
          escalatedAt:row.escalated_at||null,createdAt:row.created_at
        });
      }
      return json(req,{ok:true,cases});
    }

    if(action==="solve_help"){
      const caseId=uuid(body?.caseId),messageId=uuid(body?.messageId);
      if(!caseId||!messageId)return json(req,{ok:false,reason:"case_and_message_required"},400);
      const solved=await db.rpc("nbl_social_solve_help_case",{
        p_asker_user_id:me.userId,p_case_id:caseId,p_solution_message_id:messageId
      });
      if(solved.error)throw new Error("help_solve_failed");
      if(solved.data?.ok!==true)return json(req,{ok:false,...solved.data},409);
      return json(req,{ok:true,solution:solved.data});
    }

    if(action==="ask_grey"){
      const caseId=uuid(body?.caseId);if(!caseId)return json(req,{ok:false,reason:"case_required"},400);
      const answer=await greyEscalation(req,me,caseId);
      return json(req,{ok:true,escalated:true,message:answer});
    }

    if(action==="helper_board"){
      const board=await db.rpc("nbl_social_helper_board",{
        p_period_start:body?.periodStart||new Date(new Date().getFullYear(),new Date().getMonth(),1).toISOString(),
        p_limit:Math.max(1,Math.min(100,Number(body?.limit)||25))
      });
      if(board.error)throw new Error("helper_board_unavailable");
      return json(req,{ok:true,board:board.data});
    }

    if(action==="contact_nickname"){
      const threadId=uuid(body?.threadId);
      if(!threadId)return json(req,{ok:false,reason:"thread_required"},400);
      const raw=body?.nickname;
      if(typeof raw!=="string"||raw.length>48||/[\u0000-\u001f\u007f]/.test(raw))
        return json(req,{ok:false,reason:"invalid_contact_nickname"},400);
      const current=await thread(threadId);
      if(current?.thread_type!=="direct")return json(req,{ok:false,reason:"direct_thread_required"},403);
      // This nickname belongs ONLY to the currently signed-in member. Never rename the peer's public handle.
      const nickname=raw.trim()||null;
      const saved=await db.from("nbl_social_thread_members").update({contact_nickname:nickname})
        .eq("thread_id",threadId).eq("clerk_user_id",me.userId).select("contact_nickname").maybeSingle();
      if(saved.error||!saved.data)return json(req,{ok:false,reason:"thread_access_denied"},403);
      return json(req,{ok:true,contactNickname:saved.data.contact_nickname||null});
    }

    if(action==="mute"){
      const threadId=uuid(body?.threadId);if(!threadId)return json(req,{ok:false,reason:"thread_required"},400);
      const r=await db.from("nbl_social_thread_members").update({muted:body?.muted===true})
        .eq("thread_id",threadId).eq("clerk_user_id",me.userId).select("muted").maybeSingle();
      if(r.error||!r.data)return json(req,{ok:false,reason:"thread_access_denied"},403);
      return json(req,{ok:true,muted:r.data.muted});
    }

    if(action==="block"){
      const target=await resolveHandle(body?.handle);if(!target)return json(req,{ok:false,reason:"user_not_found"},404);
      if(target===me.userId)return json(req,{ok:false,reason:"cannot_block_self"},400);
      const r=await db.from("nbl_social_blocks").upsert({blocker_user_id:me.userId,blocked_user_id:target},{onConflict:"blocker_user_id,blocked_user_id"});
      if(r.error)throw new Error("block_failed");return json(req,{ok:true,blocked:true});
    }
    if(action==="unblock"){
      const target=await resolveHandle(body?.handle);if(!target)return json(req,{ok:false,reason:"user_not_found"},404);
      await db.from("nbl_social_blocks").delete().eq("blocker_user_id",me.userId).eq("blocked_user_id",target);
      return json(req,{ok:true,blocked:false});
    }

    if(action==="report"){
      const messageId=uuid(body?.messageId),reason=clean(body?.reason,500);
      if(!messageId||!reason)return json(req,{ok:false,reason:"message_and_reason_required"},400);
      const m=await db.from("nbl_social_messages").select("thread_id,metadata,deleted_at").eq("id",messageId).maybeSingle();
      if(m.error||!m.data||!(await member(String(m.data.thread_id),me.userId)))
        return json(req,{ok:false,reason:"message_not_found"},404);
      const urgent=urgentSafetyAllegation(reason);
      // A report is an allegation, never a finding. Persist it with limited
      // incident metadata. No raw file copy, external notification or AI scan.
      const reportMetadata={priority:urgent?"urgent":"normal",held:false,source:"member_report",review:"pending"};
      const r=await db.from("nbl_social_reports").upsert({
        reporter_user_id:me.userId,message_id:messageId,reason,status:"open",metadata:reportMetadata
      },{onConflict:"reporter_user_id,message_id"});
      if(r.error)throw new Error("report_failed");
      let held=false;
      if(urgent){
        if(m.data.deleted_at)held=true;
        else {
          const existing=(m.data.metadata&&typeof m.data.metadata==="object")?m.data.metadata:{};
          const hold=await db.from("nbl_social_messages").update({
            deleted_at:new Date().toISOString(),
            metadata:{...existing,safety:{held:true,reason:"urgent_member_report",review:"pending",heldAt:new Date().toISOString()}}
          }).eq("id",messageId).is("deleted_at",null).select("id").maybeSingle();
          if(hold.error)throw new Error("safety_hold_failed");
          held=Boolean(hold.data);
          if(!held){
            const reread=await db.from("nbl_social_messages").select("deleted_at").eq("id",messageId).maybeSingle();
            held=Boolean(reread.data?.deleted_at);
          }
        }
        if(held){
          const updated=await db.from("nbl_social_reports").update({
            metadata:{...reportMetadata,held:true}
          }).eq("reporter_user_id",me.userId).eq("message_id",messageId);
          if(updated.error)throw new Error("report_status_update_failed");
        }
      }
      return json(req,{ok:true,reported:true,priority:urgent?"urgent":"normal",held});
    }

    if(action==="safety_queue"){
      if(me.role!=="founder")return json(req,{ok:false,reason:"founder_required"},403);
      const reports=await db.from("nbl_social_reports")
        .select("id,message_id,reason,status,metadata,created_at,reviewed_at")
        .eq("status","open").order("created_at",{ascending:true}).limit(100);
      if(reports.error)throw new Error("safety_queue_unavailable");
      return json(req,{ok:true,reports:(reports.data||[]).map(safeSafetyQueueItem),
        guidance:"Do not download, copy, or redistribute suspected illegal media. Use approved legal/NCMEC reporting procedures when applicable."});
    }

    if(action==="review_report"){
      if(me.role!=="founder")return json(req,{ok:false,reason:"founder_required"},403);
      const reportId=uuid(body?.reportId);
      const disposition=clean(body?.disposition,20).toLowerCase();
      if(!reportId||!["reviewed","closed"].includes(disposition))
        return json(req,{ok:false,reason:"invalid_report_review"},400);
      // Reviewing a report NEVER restores quarantined content automatically.
      const r=await db.from("nbl_social_reports")
        .update({status:disposition,reviewed_at:new Date().toISOString()})
        .eq("id",reportId).eq("status","open").select("id").maybeSingle();
      if(r.error||!r.data)return json(req,{ok:false,reason:"report_not_open"},404);
      return json(req,{ok:true,reviewed:true,restored:false});
    }

    if(action==="delete_message"){
      const messageId=uuid(body?.messageId);if(!messageId)return json(req,{ok:false,reason:"message_required"},400);
      let q=db.from("nbl_social_messages").update({deleted_at:new Date().toISOString()}).eq("id",messageId);
      if(me.role!=="founder")q=q.eq("sender_user_id",me.userId);
      const r=await q.select("id").maybeSingle();
      if(r.error||!r.data)return json(req,{ok:false,reason:"message_not_found"},404);
      return json(req,{ok:true,deleted:true});
    }

    if(action==="broadcast"){
      if(me.role!=="founder")return json(req,{ok:false,reason:"founder_required"},403);
      const scope=clean(body?.scope,30).toLowerCase(),text=clean(body?.message,8000),title=clean(body?.title,120)||"Official NBL Message";
      if(!text||!["student","students","all_nbl"].includes(scope))return json(req,{ok:false,reason:"invalid_broadcast"},400);
      let ids:string[]=[];
      if(scope==="student"){
        const target=await resolveHandle(body?.handle);if(!target)return json(req,{ok:false,reason:"user_not_found"},404);ids=[target];
      }else if(scope==="students"){
        const g=await db.from("university_guided_access").select("clerk_user_id").eq("status","approved").limit(5000);
        ids=[...new Set((g.data||[]).map((x:any)=>String(x.clerk_user_id)))];
      }else{
        const p=await db.from("nbl_account_profiles").select("clerk_user_id").limit(5000);
        ids=[...new Set((p.data||[]).map((x:any)=>String(x.clerk_user_id)))];
      }
      if(!ids.includes(me.userId))ids.push(me.userId);
      const made=await db.from("nbl_social_threads").insert({
        thread_type:"broadcast",title,created_by:me.userId,metadata:{scope}
      }).select("id").single();
      if(made.error)throw new Error("broadcast_create_failed");
      const members=ids.map(id=>({thread_id:made.data.id,clerk_user_id:id,member_role:id===me.userId?"official":"member"}));
      for(let i=0;i<members.length;i+=500){
        const r=await db.from("nbl_social_thread_members").insert(members.slice(i,i+500));
        if(r.error)throw new Error("broadcast_members_failed");
      }
      const msg=await sendMessage(me,String(made.data.id),text,null,"founder");
      return json(req,{ok:true,threadId:made.data.id,recipients:ids.length-1,message:msg});
    }

    return json(req,{ok:false,reason:"unknown_action",allowed:[
      "social_profile","shia_friend_requests","shia_friend_approved","shia_friend_request","shia_welcome_send","shia_friend_accept","shia_friend_decline","friends_list","friend_request","friend_accept","friend_decline","friend_remove","me","find_users","members_recent","direct","room","list_threads","list_messages","send","ask_help",
      "list_help_cases","solve_help","ask_grey","helper_board","mute","block","unblock","report","safety_queue","review_report","delete_message","broadcast"
    ]},400);
  }catch(error:any){
    const reason=error?.message||"social_unavailable";
    const status=reason==="assessment_help_locked"?403:
      reason==="media_sharing_unavailable"?400:
      ["thread_access_denied","university_required","asker_required"].includes(reason)?403:
      ["user_not_found","thread_not_found","help_case_not_found"].includes(reason)?404:
      ["blocked","self_dm"].includes(reason)?409:503;
    console.error("nbl-social",reason);
    return json(req,{ok:false,reason,message:
      reason==="assessment_help_locked"?"Study Hall help is locked while your official assessment is active.":
      reason==="university_required"?"NBL University access is required for this room.":
      reason==="blocked"?"That conversation is not available.":
      reason==="self_dm"?"You cannot start a direct message with yourself.":
      reason==="media_sharing_unavailable"?"NBL Social is text-only until media safety checks are approved. Do not share media or file links.":
      "NBL Social is temporarily unavailable."
    },status);
  }
});
