import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const panel=read("pulse/member-inbox.mjs");
const pulse=read("pulse/index.html");
const app=read("messenger/social-v1.mjs");
const service=read("supabase/functions/nbl-social/index.ts");
test("Pulse native member messages reuse existing NBL authenticated service",()=>{
 for(const action of ['list_threads','list_messages','direct','send'])
  assert.match(service,new RegExp('action==="'+action+'"'));
 assert.match(app,/mountMemberInbox\(payload=>secured\(SOCIAL_API,payload\),/);
 assert.match(panel,/invoke\(body\)/);
 assert.match(panel,/action:"list_threads"/);
 assert.match(panel,/action:"list_messages"/);
 assert.match(panel,/action:"direct"/);
 assert.match(panel,/action:"send"/);
 assert.match(panel,/thread_type==="direct"/);
});
test("Pulse message buttons and direct links stay within Pulse",()=>{
 assert.match(pulse,/id="pulseMemberInboxNav"/);
 assert.match(pulse,/id="pulseMemberInbox"/);
 assert.match(pulse,/id="pulseMemberThreads"/);
 assert.match(pulse,/id="pulseMemberReplyForm"/);
 assert.match(pulse,/id="pulseInstagramInbox"/);
 assert.match(app,/showPulseMemberInbox\(item.handle\)/);
 assert.match(app,/showPulseMemberInbox\(handle\)/);
 assert.match(app,/parameters.get\("messages"\)==="1"/);
 assert.doesNotMatch(pulse,/iframe id="pulseMessengerFrame"/);
});
test("Pulse DMs are never placed in public feed or used for Meta messaging",()=>{
 assert.match(panel,/document\.createElement\(tag\)/);
 assert.match(panel,/textContent=String\(text\)/);
 assert.doesNotMatch(panel,/innerHTML|localStorage|sessionStorage|fetch\(|STREAM_BRIDGE|META_COMMUNITY_API|instagram_business/);
 assert.match(service,/thread_access_denied/);
 assert.match(service,/student_contact_restricted/);
 assert.match(service,/blocked/);
});

test("Pulse Connect message deletion is sender-only, explicitly confirmed and backend-verified",()=>{
 assert.match(service,/action==="delete_message"/);
 assert.match(panel,/m\.sender\?\.userId===actor/);
 assert.match(panel,/getActor\(\)!==actor/);
 assert.match(panel,/window\.confirm\("Remove this message for everyone/);
 assert.match(panel,/action:"delete_message",messageId:m\.id/);
 assert.match(panel,/result\.deleted!==true/);
 assert.match(panel,/removed\.add\(actor\+":"\+m\.id\)/);
 assert.match(panel,/version!==readVersion/);
 assert.match(app,/accountChanged\?null:state\.clerk\?\.user\?\.id/);
 assert.match(app,/rows=hiddenOnReport\.visibleRows\(state\.user\?\.id,"post",rows\)\.filter\(row=>!deletedPostIds\.has\(row\.id\)&&!row\.deleted_at\)/);
});

test("Pulse Connect web safety parity: report, mute, block use existing verified actions",()=>{
 for(const action of ['mute','block','unblock','report'])
  assert.match(service,new RegExp('action==="'+action+'"'));
 assert.match(panel,/action:"report",messageId:m\.id,reason/);
 assert.match(panel,/result\.reported!==true/);
 assert.match(panel,/actor&&!outgoing&&!deleted/);
 assert.match(panel,/action:"mute",threadId:active,muted:wanted/);
 assert.match(panel,/result\.muted!==wanted/);
 assert.match(panel,/action:unblocking\?"unblock":"block",handle/);
 assert.match(panel,/result\.blocked!==!unblocking/);
 assert.match(panel,/peerHandleOf/);
 assert.doesNotMatch(panel,/innerHTML|localStorage|sessionStorage/);
});
