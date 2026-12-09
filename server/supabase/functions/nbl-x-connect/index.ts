// Pulse X connector: user-authorized OAuth 2.0 PKCE, encrypted per-account tokens, explicit text posting.
// Never trusts a browser-selected account or exposes an API credential. No background posts, media or billing automation.
import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import {createClient} from "npm:@supabase/supabase-js@2.57.4";
import {createRemoteJWKSet,jwtVerify} from "npm:jose@5.9.6";

const PROJECT=(Deno.env.get("SUPABASE_URL")||"").replace(/\/+$/,"");
const SERVICE=Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")||"";
const CLIENT_ID=(Deno.env.get("NBL_PULSE_X_CLIENT_ID")||"").trim();
const CLIENT_SECRET=(Deno.env.get("NBL_PULSE_X_CLIENT_SECRET")||"").trim();
const AES_SECRET=(Deno.env.get("NBL_CONNECT_TOKEN_AES_KEY")||"").trim();
const APP="https://newbeansland.org/pulse/publish.html";
const CALLBACK=PROJECT+"/functions/v1/nbl-x-connect/callback";
const ISSUER="https://clerk.newbeansland.org";
const JWKS=createRemoteJWKSet(new URL(ISSUER+"/.well-known/jwks.json"));
const DB=createClient(PROJECT,SERVICE,{auth:{persistSession:false,autoRefreshToken:false}});
const ORIGINS=new Set(["https://newbeansland.org","https://www.newbeansland.org"]);
const SCOPES=["tweet.read","tweet.write","users.read","offline.access"];
const ENCODER=new TextEncoder();

function response(req:Request,data:unknown,status=200){
 const origin=req.headers.get("origin")||"";
 const headers:Record<string,string>={
  "content-type":"application/json; charset=utf-8","cache-control":"no-store","vary":"Origin",
  "access-control-allow-methods":"POST,GET,OPTIONS","access-control-allow-headers":"authorization,content-type"
 };
 if(ORIGINS.has(origin))headers["access-control-allow-origin"]=origin;
 return new Response(JSON.stringify(data),{status,headers});
}
function finish(reason:string){
 return Response.redirect(APP+"?x_connect="+encodeURIComponent(reason),303);
}
function base64(bytes:Uint8Array){
 let result="";for(let p=0;p<bytes.length;p+=8192)result+=String.fromCharCode(...bytes.subarray(p,p+8192));
 return btoa(result);
}
function randomUrlSafe(size:number){
 return base64(crypto.getRandomValues(new Uint8Array(size))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
async function digest(raw:string){
 return base64(new Uint8Array(await crypto.subtle.digest("SHA-256",ENCODER.encode(raw)))).replace(/\+/g,"-").replace(/\//g,"_").replace(/=+$/,"");
}
async function encryptionKey(){
 if(!AES_SECRET)throw Error("x_encryption_not_configured");
 const bytes=Uint8Array.from(atob(AES_SECRET),c=>c.charCodeAt(0));
 if(bytes.byteLength!==32)throw Error("x_encryption_not_configured");
 return crypto.subtle.importKey("raw",bytes,{name:"AES-GCM"},false,["encrypt","decrypt"]);
}
async function seal(value:string){
 if(!value||value.length>10000)throw Error("invalid_x_token");
 const iv=crypto.getRandomValues(new Uint8Array(12));
 const raw=new Uint8Array(await crypto.subtle.encrypt({name:"AES-GCM",iv},await encryptionKey(),ENCODER.encode(value)));
 return {ciphertext:base64(raw),nonce:base64(iv)};
}
async function open(ciphertext:string,nonce:string){
 const iv=Uint8Array.from(atob(nonce),c=>c.charCodeAt(0));
 const ciphertextBytes=Uint8Array.from(atob(ciphertext),c=>c.charCodeAt(0));
 if(iv.length!==12||ciphertextBytes.length<17)throw Error("invalid_x_token");
 return new TextDecoder().decode(await crypto.subtle.decrypt({name:"AES-GCM",iv},await encryptionKey(),ciphertextBytes));
}
function configured(){
 return CLIENT_ID.length>=8&&CLIENT_SECRET.length>=12&&AES_SECRET.length>=40&&!!SERVICE&&!!PROJECT;
}
async function user(req:Request){
 const auth=req.headers.get("authorization")||"";
 if(!/^Bearer\s+/i.test(auth))return null;
 try {
  const {payload}=await jwtVerify(auth.replace(/^Bearer\s+/i,"").trim(),JWKS,{issuer:ISSUER});
  return typeof payload.sub==="string"&&payload.sub.length>0?payload.sub:null;
 }catch{return null;}
}
function authHeader(){return "Basic "+btoa(CLIENT_ID+":"+CLIENT_SECRET);}
async function tokenRequest(data:URLSearchParams){
 try{
  const r=await fetch("https://api.x.com/2/oauth2/token",{
   method:"POST",redirect:"error",headers:{"authorization":authHeader(),"content-type":"application/x-www-form-urlencoded","accept":"application/json"},
   body:data.toString(),signal:AbortSignal.timeout(12000)
  });
  const value=await r.json().catch(()=>null);
  if(!r.ok||typeof value?.access_token!=="string"||value.access_token.length<12)return null;
  return value;
 }catch{return null;}
}
function expiry(seconds:unknown){
 const n=Number(seconds);
 return Number.isFinite(n)&&n>0?new Date(Date.now()+Math.min(n,86400)*1000).toISOString():null;
}
async function xApi(method:"GET"|"POST",path:string,access:string,body?:unknown){
 try{
  const r=await fetch("https://api.x.com"+path,{method,redirect:"error",
   headers:{"authorization":"Bearer "+access,"accept":"application/json",...(method==="POST"?{"content-type":"application/json"}:{})},
   ...(method==="POST"?{body:JSON.stringify(body)}:{}),signal:AbortSignal.timeout(15000)});
  const data=await r.json().catch(()=>null);
  return {ok:r.ok,data,status:r.status};
 }catch{return {ok:false,data:null,status:0};}
}
async function account(owner:string){
 const r=await DB.from("nbl_connected_accounts")
  .select("external_account_id,external_label,token_ciphertext,token_nonce,token_expires_at,refresh_ciphertext,refresh_nonce,permissions")
  .eq("clerk_user_id",owner).eq("provider","x").maybeSingle();
 if(r.error)throw Error("x_account_store_unavailable");
 return r.data;
}
async function connectionStatus(req:Request,owner:string){
 if(!configured())return response(req,{ok:true,configured:false,connected:false,reason:"x_app_not_configured"});
 try{
  const row=await account(owner);
  const reusable=!!row&&(!row.token_expires_at||Date.parse(row.token_expires_at)>Date.now()+90_000||
    !!(row.refresh_ciphertext&&row.refresh_nonce));
  return response(req,{ok:true,configured:true,connected:!!row,
   account:row?String(row.external_label||"X account").slice(0,80):null,
   text_only:true,can_publish:reusable,paid_api:true});
 }catch{return response(req,{ok:false,reason:"x_account_store_unavailable"},503);}
}
async function begin(req:Request,owner:string){
 if(!configured())return response(req,{ok:false,reason:"x_app_not_configured"},503);
 try{
  const state=randomUrlSafe(32),verifier=randomUrlSafe(48),challenge=await digest(verifier),hash=await digest(state);
  const encrypted=await seal(verifier);
  const saved=await DB.from("nbl_connect_oauth_states").insert({
   state_hash:hash,provider:"x",clerk_user_id:owner,
   expires_at:new Date(Date.now()+10*60*1000).toISOString(),
   pkce_verifier_ciphertext:encrypted.ciphertext,pkce_verifier_nonce:encrypted.nonce
  });
  if(saved.error)return response(req,{ok:false,reason:"x_oauth_state_unavailable"},503);
  const url=new URL("https://x.com/i/oauth2/authorize");
  const params={response_type:"code",client_id:CLIENT_ID,redirect_uri:CALLBACK,
   scope:SCOPES.join(" "),state,code_challenge:challenge,code_challenge_method:"S256"};
  for(const [key,value] of Object.entries(params))url.searchParams.set(key,value);
  return response(req,{ok:true,authorization_url:url.toString()});
 }catch{return response(req,{ok:false,reason:"x_connection_unavailable"},503);}
}
async function callback(req:Request){
 if(!configured())return finish("x_app_not_configured");
 const url=new URL(req.url);
 if(url.searchParams.has("error"))return finish("x_connection_declined");
 const state=url.searchParams.get("state")||"",code=url.searchParams.get("code")||"";
 if(!/^[A-Za-z0-9_-]{40,100}$/.test(state)||!code||code.length>2048)return finish("x_invalid_callback");
 try{
  const hash=await digest(state),now=new Date().toISOString();
  // Compare-and-set means the state can be redeemed only once, by the original initiating member.
  const pending=await DB.from("nbl_connect_oauth_states").update({consumed_at:now})
   .eq("state_hash",hash).eq("provider","x").is("consumed_at",null).gt("expires_at",now)
   .select("clerk_user_id,pkce_verifier_ciphertext,pkce_verifier_nonce").maybeSingle();
  const row=pending.data;
  if(pending.error||!row?.clerk_user_id||!row.pkce_verifier_ciphertext||!row.pkce_verifier_nonce)
   return finish("x_state_expired");
  const verifier=await open(row.pkce_verifier_ciphertext,row.pkce_verifier_nonce);
  const grant=await tokenRequest(new URLSearchParams({grant_type:"authorization_code",code,redirect_uri:CALLBACK,code_verifier:verifier,client_id:CLIENT_ID}));
  if(!grant)return finish("x_token_exchange_failed");
  // Identity lookup is real X API evidence, not a self-declared account name.
  const me=await xApi("GET","/2/users/me",grant.access_token);
  const profile=me.data?.data;
  if(!me.ok||!/^\d{1,30}$/.test(String(profile?.id||""))||typeof profile.username!=="string")
   return finish("x_account_verification_failed");
  const grantScopes=typeof grant.scope==="string"?grant.scope.split(/\s+/):[];
  if(!grantScopes.includes("tweet.write"))return finish("x_write_permission_missing");
  const at=await seal(grant.access_token);
  const refresh=typeof grant.refresh_token==="string"&&grant.refresh_token?await seal(grant.refresh_token):null;
  const connectedAt=new Date().toISOString();
  const stored=await DB.from("nbl_connected_accounts").upsert({
   clerk_user_id:row.clerk_user_id,provider:"x",
   external_account_id:String(profile.id),external_label:"@"+profile.username.slice(0,30),
   token_ciphertext:at.ciphertext,token_nonce:at.nonce,token_expires_at:expiry(grant.expires_in),
   refresh_ciphertext:refresh?.ciphertext||null,refresh_nonce:refresh?.nonce||null,
   refresh_expires_at:null,permissions:{scopes:grantScopes,posting:"text",api:"x_v2",verified_user:true},
   connected_at:connectedAt,updated_at:connectedAt
  },{onConflict:"clerk_user_id,provider"});
  return finish(stored.error?"x_account_save_failed":"connected");
 }catch{return finish("x_connection_unavailable");}
}
async function validAccess(owner:string){
 const row=await account(owner);
 if(!row)return {token:null,reason:"x_account_not_connected"};
 if(!Array.isArray(row.permissions?.scopes)||!row.permissions.scopes.includes("tweet.write"))
  return {token:null,reason:"x_write_permission_missing"};
 try{
  if(!row.token_expires_at||Date.parse(row.token_expires_at)>Date.now()+90_000)
   return {token:await open(row.token_ciphertext,row.token_nonce)};
  if(!row.refresh_ciphertext||!row.refresh_nonce)return {token:null,reason:"x_reconnect_required"};
  const refresh=await open(row.refresh_ciphertext,row.refresh_nonce);
  const grant=await tokenRequest(new URLSearchParams({grant_type:"refresh_token",refresh_token:refresh,client_id:CLIENT_ID}));
  if(!grant)return {token:null,reason:"x_reconnect_required"};
  const at=await seal(grant.access_token);
  const rotated=typeof grant.refresh_token==="string"&&grant.refresh_token?await seal(grant.refresh_token):null;
  // Never update another account or an independently replaced grant.
  const changed=await DB.from("nbl_connected_accounts").update({
   token_ciphertext:at.ciphertext,token_nonce:at.nonce,token_expires_at:expiry(grant.expires_in),
   ...(rotated?{refresh_ciphertext:rotated.ciphertext,refresh_nonce:rotated.nonce}:{}),
   updated_at:new Date().toISOString()
  }).eq("clerk_user_id",owner).eq("provider","x").eq("token_ciphertext",row.token_ciphertext).select("external_account_id");
  if(changed.error||changed.data?.length!==1)return {token:null,reason:"x_reconnect_required"};
  return {token:grant.access_token};
 }catch{return {token:null,reason:"x_reconnect_required"};}
}
async function publish(req:Request,owner:string,payload:any){
 if(!configured())return response(req,{ok:false,reason:"x_app_not_configured"},503);
 if(payload?.confirm!=="publish")return response(req,{ok:false,reason:"explicit_post_confirmation_required"},400);
 if(payload?.media_url||payload?.media_type||payload?.media_ids)
  return response(req,{ok:false,reason:"x_media_not_supported_yet"},400);
 const text=typeof payload.text==="string"?payload.text.trim():"";
 if(!text||[...text].length>280||text.length>2000)
  return response(req,{ok:false,reason:"x_text_must_be_1_to_280_characters"},400);
 const auth=await validAccess(owner);
 if(!auth.token)return response(req,{ok:false,reason:auth.reason||"x_reconnect_required"},403);
 // A single request only, following explicit per-post confirmation. Never retry an uncertain response.
 const posted=await xApi("POST","/2/tweets",auth.token,{text});
 const id=String(posted.data?.data?.id||"");
 if(!posted.ok||!/^\d{1,30}$/.test(id))
  return response(req,{ok:false,reason:posted.status===401||posted.status===403?"x_permission_or_credits_required":
   posted.status===429?"x_rate_limit_reached":(posted.status===0||posted.status>=500)?"x_post_status_unknown_do_not_retry_blindly":"x_provider_rejected_post",
   provider_status:posted.status||null},502);
 return response(req,{ok:true,published:true,post_id:id,post_url:"https://x.com/i/web/status/"+id});
}
async function disconnect(req:Request,owner:string,payload:any){
 if(payload?.confirm!=="disconnect")return response(req,{ok:false,reason:"explicit_disconnect_confirmation_required"},400);
 const result=await DB.from("nbl_connected_accounts").delete().eq("clerk_user_id",owner).eq("provider","x");
 return result.error?response(req,{ok:false,reason:"x_disconnect_unavailable"},503):
  response(req,{ok:true,disconnected:true});
}
Deno.serve(async(req:Request)=>{
 const path=new URL(req.url).pathname;
 if(req.method==="OPTIONS")return response(req,{ok:true});
 if(req.method==="GET"&&path.endsWith("/nbl-x-connect/callback"))return callback(req);
 if(req.method!=="POST")return response(req,{ok:false,reason:"method_not_allowed"},405);
 const origin=req.headers.get("origin")||"";
 if(origin&&!ORIGINS.has(origin))return response(req,{ok:false,reason:"origin_not_allowed"},403);
 const id=await user(req);
 if(!id)return response(req,{ok:false,reason:"nbl_sign_in_required"},401);
 let body:any=null;
 try{
  if(Number(req.headers.get("content-length")||0)>8192)return response(req,{ok:false,reason:"request_too_large"},413);
  const raw=await req.text();
  if(raw.length>8192)return response(req,{ok:false,reason:"request_too_large"},413);
  body=JSON.parse(raw);
 }catch{return response(req,{ok:false,reason:"invalid_json"},400);}
 if(!body||typeof body!=="object"||Array.isArray(body))return response(req,{ok:false,reason:"invalid_request"},400);
 switch(body.action){
  case "configuration":return connectionStatus(req,id);
  case "begin":return begin(req,id);
  case "publish":return publish(req,id,body);
  case "disconnect":return disconnect(req,id,body);
  default:return response(req,{ok:false,reason:"unknown_action"},400);
 }
});
