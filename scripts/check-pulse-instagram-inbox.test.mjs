import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const api=read("server/supabase/functions/nbl-instagram-connect/index.ts");
const ui=read("pulse/index.html");
const panel=read("pulse/instagram-inbox.mjs");
const social=read("messenger/social-v1.mjs");
const connectBootstrap=read("pulse/connect-bootstrap.mjs");
const redesign=read("pulse/pulse-redesign.css");
test("Instagram Direct API stays founder-only and requires browser Origin",()=>{
 assert.match(api,/async function privateInbox\(/);
 assert.match(api,/if\(!ORIGINS\.has\(origin\)\)/);
 assert.match(api,/const actor=await founderUser\(req\)/);
 assert.match(api,/if\(!actor\)return response\(req,\{ok:false,reason:"founder_access_required"\},403\)/);
 assert.match(api,/const ig=await officialInstagramInboxAccount\(grant\.token\)/);
 assert.match(api,/if\(!owner\|\|others\.length!==1/);
 assert.match(api,/reason:"conversation_not_owned"/);
 assert.match(api,/if\(body\.confirm!=="send"/);
 assert.match(api,/reason:"instagram_dm_reply_window_closed"/);
 assert.match(api,/Date\.now\(\)-lastInbound<=24\*60\*60\*1000/);
 assert.match(api,/https:\/\/"\+ig\.host\+"\/"\+VERSION/);
 assert.match(api,/ig\.host==="graph\.facebook\.com"\?ig\.pageId:ig\.id/);
 assert.doesNotMatch(api,/console\.(log|warn|error)\([^\n]*(message|token|raw|body)\b/i);
});
test("Instagram Inbox reads Meta conversations and messages with no DM persistence",()=>{
 assert.match(api,/inboxId\+"\/conversations"/);
 assert.match(api,/encodeURIComponent\(conversationId\)\+"\/messages"/);
 assert.match(api,/safeMessage/);
 assert.match(api,/async function founderInboxToken\(userId:string\)/);
 assert.match(api,/\.eq\("clerk_user_id",userId\)\.eq\("provider","instagram"\)/);
 assert.match(api,/crypto\.subtle\.decrypt\(/);
 assert.match(api,/const grant=await founderInboxToken\(actor\)/);
 assert.match(api,/if\(!grant\.token\)/);
 assert.match(api,/async function officialInstagramAccount\(accessToken=INSTAGRAM_TOKEN\)/);
 assert.match(api,/instagram_authorization_received/);
 assert.match(api,/reply_window_open:replyWindowOpen/);
 assert.match(api,/processing:"inbox_polling"/);
 assert.doesNotMatch(api,/nbl_ig_dm_messages|nbl_ig_dm_threads/);
});
test("Pulse Founder inbox is on the Pulse page with a separate NBL Messenger link",()=>{
 assert.match(ui,/id="pulseInstagramInboxNav"/);
 assert.match(ui,/id="pulseInstagramInbox"/);
 assert.match(ui,/id="pulseIgConversations"/);
 assert.match(ui,/id="pulseIgThread"/);
 assert.match(ui,/id="pulseIgReplyForm"/);
 assert.match(ui,/id="pulseIgClose"/);
 assert.match(ui,/id="pulseIgRefresh"/);
 assert.match(ui,/id="pulseIgConnect"/);
 assert.match(panel,/invoke\("\/begin",\{\}\)/);
 assert.match(panel,/location\.assign\(url\.href\)/);
 assert.match(social,/parameters\.get\("instagram_dm"\)==="1"/);
 assert.match(api,/instagram_dm=1&instagram_connect=/);
 assert.doesNotMatch(panel,/messaging permission is not approved for this connected account\/app/);
 assert.match(ui,/href="\/messenger\/"/);
 assert.match(ui,/src="\/messenger\/social-v1\.mjs\?v=[A-Za-z0-9_-]+"/);
 assert.match(social,/import \{mountInstagramInbox\} from "\.\.\/pulse\/instagram-inbox\.mjs/);
 assert.match(social,/if\(state\.me\?\.role==="founder"&&location\.pathname\.startsWith\("\/pulse"\)\)/);
 assert.match(social,/mountInstagramInbox\(\(path,payload\)=>secured\(INSTAGRAM_API\+path,payload\)\)/);
});
test("Only explicit sends can message; no demo fakes, leaked tokens or HTML injection",()=>{
 assert.match(panel,/window\.confirm\("Send this private reply/);
 assert.match(panel,/confirm:"send"/);
 assert.match(panel,/invoke\("\/inbox\/"\+path,payload\)/);
 assert.match(panel,/document\.createElement\(tag\)/);
 assert.match(panel,/textContent=String\(text\)/);
 assert.doesNotMatch(panel,/innerHTML|localStorage|sessionStorage|console\.log|autoReply|fakeMessage|testMessage/);
 assert.match(panel,/document\.visibilityState==="visible"/);
 assert.match(panel,/window\.setInterval/);
});

test("OAuth state is one-time, tied to Founder and lasts through Meta business selection",()=>{
 assert.match(api,/Date\.now\(\)\+60\*60\*1000/,"Allow one hour for existing asset selection");
 assert.match(api,/state_hash:hashed,provider:"instagram",clerk_user_id:id/);
 assert.match(api,/\.eq\("state_hash",hashed\)\.eq\("provider","instagram"\)\.is\("consumed_at",null\)/);
 assert.match(api,/\.gt\("expires_at",now\)/);
 assert.match(api,/auth_type:"rerequest"/,"Re-request permissions when the config has been corrected");
 assert.match(api,/config_id:CONFIG_ID/,"Use the existing Business Login config rather than a second Instagram app");
 assert.doesNotMatch(api,/url\.searchParams\.set\("scope"/,"Business Login config_id is the permission authority");
});
test("Meta Business Login Instagram messaging grant is checked and recorded without leaking secrets",()=>{
 assert.match(api,/REQUIRED_DM_PERMISSION="instagram_manage_messages"/);
 assert.match(api,/async function inspectMessagingGrant\(token:string\)/);
 assert.match(api,/graph\.facebook\.com\/"\+VERSION\+"\/me\/permissions/);
 assert.match(api,/authorization":"Bearer "\+token/);
 assert.match(api,/messaging:dmGrant\.status,required_messaging_permission:REQUIRED_DM_PERMISSION/);
 assert.match(api,/granted_scopes:dmGrant\.granted/);
 assert.match(api,/dmGrant\.status==="missing"\?"instagram_dm_permission_missing":"instagram_authorization_received"/);
 assert.match(api,/data\.permissions\?\.messaging==="missing"/);
 assert.match(api,/reason:"instagram_dm_permission_missing"/);
 assert.doesNotMatch(api,/console\.(log|warn|error)\(/,"OAuth state, user tokens and message contents stay out of logs");
});
test("Pulse inbox explains Meta permission remediation without claiming a real DM exchange",()=>{
 assert.match(panel,/instagram_dm_permission_missing:/);
 assert.match(panel,/instagram_manage_messages is missing from the existing Facebook Login for Business configuration/);
 assert.match(panel,/Press Refresh inbox to verify messaging access/);
 assert.match(panel,/connected==="instagram_dm_permission_missing"/);
 assert.doesNotMatch(panel,/instagram_business_manage_messages/,"Do not mix Instagram Login and Facebook Login scopes");
});

test("Instagram Facebook Login inbox uses the verified linked Page token and opaque safe IDs",()=>{
 assert.match(api,/async function officialInstagramInboxAccount/);
 assert.match(api,/page\.access_token,via:"page",pageId/);
 assert.match(api,/instagram_business_account\{id,username\}/);
 assert.match(api,/const inboxId=ig\.host==="graph\.facebook\.com"\?ig\.pageId:ig\.id/);
 assert.match(api,/params\.platform="instagram"/);
 assert.match(api,/graphInboxRead\(encodeURIComponent\(conversationId\)/);
 assert.match(api,/ownIds\.has\(String\(p\?\.id/);
 assert.match(panel,/instagram_dm_page_access_required:/);
});

test("IG text reply follows Meta's Page form envelope and preserves retry state",()=>{
 assert.match(api,/new URLSearchParams\(\{recipient:JSON.stringify\(payload.recipient\),messaging_type:"RESPONSE",message:JSON.stringify\(payload.message\)\}\)/);
 assert.match(api,/application\/x-www-form-urlencoded/);
 assert.match(api,/subcode===2534022\?"instagram_dm_reply_window_closed":/);
 assert.match(api,/const payload=\{recipient:\{id:String\(others\[0\]\.id\)\},message:\{text:message\.trim\(\)\}\};/);
 assert.match(api,/\}\):JSON\.stringify\(payload\);/);
 assert.match(api,/meta_error_subcode:subcode\|\|null/);
 assert.match(panel,/finally\{pending=false;updateReply\(canReply\);\}/);
 assert.match(panel,/submit.disabled=pending\|\|!canReply/);
 assert.doesNotMatch(panel,/submit.disabled=field.disabled===false/);
 assert.match(ui,/id="pulseIgReplyStatus"/);
 assert.match(social,/error.metaCode=Number\(data.meta_error_code\)/);
});
test("Provider error codes remain visible",async()=>{
 const {errorText}=await import("../pulse/instagram-inbox.mjs");
 const error=Object.assign(new Error("instagram_dm_permission_or_token_required"),{metaCode:10,metaSubcode:2018001});
 assert.match(errorText(error),/Meta code 10\/2018001/);
 assert.match(errorText(error),/app-role account/);
});
test("Standalone Connect preserves the same safe IG error fields as regular Pulse",async()=>{
 // Both invoke paths copy the same allowlisted display fields; neither
 // may drop them (Counsel #924 review) or pass raw provider payloads.
 for(const source of [social,connectBootstrap]){
  assert.match(source,/error\.metaTrace=/);
  assert.match(source,/error\.metaCode=Number\(data\.meta_error_code\)/);
  assert.match(source,/error\.metaSubcode=Number\(data\.meta_error_subcode\)/);
  assert.match(source,/error\.denialSource=\["local","provider","provider_unconfirmed"\]\.includes\(data\.denial_source\)/);
  assert.match(source,/error\.route=\["page","instagram_login"\]\.includes\(data\.route\)/);
 }
 const {errorText}=await import("../pulse/instagram-inbox.mjs");
 const error=Object.assign(new Error("instagram_dm_reply_window_closed"),{metaCode:10,metaSubcode:2534022,metaTrace:"APMaOuV_2JbGxAPLiEDsYSH",denialSource:"provider",route:"page"});
 const text=errorText(error);
 assert.match(text,/Meta code 10\/2534022/);
 assert.match(text,/Trace: APMaOuV_2JbGxAPLiEDsYSH/);
 assert.match(text,/Denied by: provider/);
 assert.match(text,/Route: linked Page/);
});

 test("Optional diagnostics cannot replace required inbox fields and expose only bounded results",()=>{
 assert.match(api,/optionalRead=.*graphInboxRead/);
 assert.match(api,/optionalRead\(encodeURIComponent\(conversationId\),"is_owner"\)/);
 assert.match(api,/if\(threadOwner===false\)return response/);
 assert.match(api,/recipient_identity_matches:recipientIdentity,token_identity_matches:pageTokenIdentity/);
 assert.match(api,/meta_trace_id:trace/);
 assert.match(panel,/App owns thread:/);
 assert.match(panel,/data.is_owner!==false/);
 assert.match(social,/error.metaTrace=/);
 });

test("Instagram token-check is founder-only and probes the DM grant path",()=>{
 const start=api.indexOf('pathname.endsWith("/token-check")');
 const end=api.indexOf('if(req.method==="GET")return response(req,{',start);
 assert.ok(start>0&&end>start);
 const tokenCheck=api.slice(start,end);
 assert.match(tokenCheck,/const actor=await founderUser\(req\)/);
 assert.match(tokenCheck,/if\(!actor\)return response\(req,\{ok:false,reason:"founder_access_required"\},403\)/);
 assert.match(tokenCheck,/const grant=await founderInboxToken\(actor\)/);
 assert.match(tokenCheck,/const permissions=await inspectMessagingGrant\(grant\.token\)/);
 assert.match(tokenCheck,/const ig=await officialInstagramInboxAccount\(grant\.token\)/);
 assert.match(tokenCheck,/graphInboxRead\(inboxId\+"\/conversations",params,ig\)/);
 assert.match(tokenCheck,/inboxRead:"verified"/);
 assert.match(tokenCheck,/legacy_token_probe:legacy/);
 assert.doesNotMatch(tokenCheck,/publishing_status:"not_verified"/);
 assert.doesNotMatch(tokenCheck,/\.\.\.check,publishing_status/);
});

test("IG thread title ellipsizes instead of wrapping letter-by-letter on phones",()=>{
 assert.match(redesign,/\.pulse-ig-inbox \.pulse-connect-chat-who h3 \{[^}]*white-space: nowrap;[^}]*text-overflow: ellipsis;/s);
 assert.doesNotMatch(redesign,/\.pulse-ig-inbox \.pulse-connect-chat-who h3 \{[^}]*overflow-wrap: anywhere/s);
 assert.match(redesign,/\.pulse-ig-inbox \.pulse-connect-chat-head \{\s*flex-wrap: wrap;/);
 assert.match(ui,/pulse-redesign\.css\?v=20261228-ig-title-fix/);
});
