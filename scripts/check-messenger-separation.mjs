// Pulse Connect: source-only release gate. Does not access user content.
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read = p => readFileSync(new URL("../" + p, import.meta.url), "utf8");
const app = read("messenger/index.html");
const js = read("messenger/app.js");
const manifest = JSON.parse(read("messenger/manifest.webmanifest"));
const sw = read("messenger/sw.js");
const university = read("university-campus.html");
const oldHumanChat = read("member-chat.html");
const website = read("index.html");

assert.match(app, /<h1>[\s\S]*?Pulse Connect<\/h1>/);
assert.match(app, /href="\/messenger\/manifest.webmanifest"/);
assert.match(app, /src="\/messenger\/app.js/);
assert.match(app, /data-chat-find-form/);
assert.match(app, /data-chat-send-form/);
assert.match(app, /nbl-infinity-sound.js/);
assert.equal(manifest.scope, "/messenger/");
assert.equal(manifest.display, "standalone");

assert.match(js, /functions\/v1\/nbl-social/);
assert.doesNotMatch(js, /const NBL_CORE_API/);
assert.doesNotMatch(js, /nbl-chat-gateway|beans-public|\bcredit\.debit\b/);
for(const action of ['"list_threads"','"list_messages"','"find_users"','"direct"','"send"','"block"','"report"']){
  assert.ok(js.includes(action), `Existing human messaging action lost: ${action}`);
}
assert.match(sw, /NEVER cache identity, messages, or Supabase responses/);
assert.match(sw, /event.request.method !== "GET"/);
assert.match(sw, /SHELL.includes\(url.pathname\)/);
assert.doesNotMatch(sw, /functions\/v1|clerk\.newbeansland\.org/);

// Messenger and independent school are separate websites. Old .org campus redirects.
assert.match(university, /url=https:\/\/nblschool\.com\//);
assert.match(oldHumanChat, /data-chat-send-form/); // old bookmarks still work
assert.match(website, /href="\/pulse\//);
assert.match(website, /class="nav-pulse-launch"/);
assert.doesNotMatch(website, /people talking to people/i);
assert.doesNotMatch(website,/class="world-card messenger-world-card|class="nav-messenger-launch"/);
assert.match(app, /href="\/pulse\/"/);
assert.match(app, /data-chat-featured-founder hidden/);
assert.match(js, /action:"find_users",q:"NBLFounderOfficial"/);
assert.match(js, /user\.verified===true/); // discoverable without Beans

// A zero-thread inbox is NOT proof that nobody else has registered.
// Welcome existing verified Founder without inventing fake member profiles.
assert.match(app, /data-chat-invite hidden/);
assert.match(app, /data-chat-share-invite/);
assert.match(app, /data-chat-copy-invite/);
assert.match(app, /data-chat-handle-setup hidden/);
assert.match(app, /data-chat-founder-marker hidden/);
// Private campus remains separate; none of its promotional breadcrumbs appear in Messenger.
assert.doesNotMatch(app, /Class Chat|Study Hall|Student rooms|University Social Chat|University enrollment|university-campus\.html/);
assert.match(app, /data-chat-account-toggle/);
assert.doesNotMatch(app, /pulse-embedded|iframe/);
assert.match(app,/href="\/messenger\/messenger-skin.css\?v=20261129-single-page-scroll"/);
assert.match(app,/data-chat-app hidden/);
assert.match(app, /data-chat-profile-form/);
assert.match(app, /data-chat-open-clerk/);
assert.match(app, /data-chat-download-messages/);
// Hosted account profile is the reliable path for Facebook/Google connection management.
assert.ok(!js.includes("openUserProfile("), "The broken embedded Clerk profile action must not be used");
assert.ok(js.includes('location.assign(ACCOUNT_PORTAL+"/user?redirect_url="+encodeURIComponent(returnUrl));'),
  "Manage connections must navigate to the hosted Clerk profile and back to Messenger");
assert.ok(app.includes('/messenger/app.js?v=20261224-real-phone-push'),
  "Pulse Messenger must load the current account and call handler");
assert.match(js, /accountRequest\("profile"/);
assert.match(js, /filter\(row=>row\.thread_type==="direct"\)/);
assert.match(js, /callButton.hidden=!ready\|\|state.selected\?\.thread_type!=="direct"/);
assert.match(js, /const callWindow=window\.open\("","_blank"\)/);
assert.match(js, /callWindow\.location\.replace\(callerUrl\.href\)/);
assert.doesNotMatch(js,/callButton\.hidden[^;]*state\.me\?\.role/);
assert.match(js, /Recent direct messages only: up to 200 threads and the latest 100 messages per thread/);
assert.match(app, /href="\/account\.html"/);
assert.match(js, /const INVITE_URL="https:\/\/newbeansland\.org\/messenger\/index\.html"/);
assert.match(js, /const founder=state\.me\?\.role==="founder"/);
assert.match(js, /if\(invite\)invite\.hidden=!empty/);
assert.match(js, /await navigator\.share\(/);
assert.match(js, /navigator\.clipboard\?\.writeText/);
assert.ok(js.includes('$("[data-chat-invite]").hidden=true;'), "Account switch must hide prior account welcome");
assert.match(js, /navigator\.contacts\?\.select/);
assert.doesNotMatch(app, /type="file"/);
assert.match(sw, /nbl-messenger-shell-20261224-real-push-test/);
assert.match(sw,/messenger\/messenger-skin.css/);


for(const item of [
 "data-chat-notification-settings",
 "data-chat-notify-enable",
 "data-chat-notify-disable",
 "data-chat-notify-preview",
 "nbl-infinity-sound.js"
])assert.ok(app.includes(item),"Phone notification UI lost: "+item);
for(const item of [
 'action:"push_config"',
 'action:"push_subscribe"',
 'action:"push_unsubscribe"',
 'action:"push_test"',
 'reg.pushManager.subscribe({',
 'result.accepted!==true',
 'window.Notification.requestPermission()',
 'await forgetPushForDifferentAccount(userId)',
 'await disablePhonePush()'
])assert.ok(js.includes(item),"Phone push workflow lost: "+item);
// Founder operations are not shipped in the customer-facing Messenger HTML or JS.
for(const forbidden of ["data-chat-notification-founder","notification-founder","Founder controls","push_template_set","saveFounderPhoneTemplate"]){
 assert.ok(!app.includes(forbidden),"Public Messenger HTML exposes an internal form: "+forbidden);
 assert.ok(!js.includes(forbidden),"Public Messenger JS exposes internal control code: "+forbidden);
}
assert.match(app,/data-chat-notification-settings hidden/);
assert.match(js,/window.NBLMessengerSounds\?\.play\("message"\)/);
assert.match(sw,/self.addEventListener\("push"/);
assert.match(sw,/self.addEventListener\("notificationclick"/);
assert.match(sw,/new URL\(target,self.location.origin\)/);
assert.doesNotMatch(sw,/event\.data\?\.json\(\)[\s\S]*token/);
assert.doesNotMatch(app,/type="file"/);

// Pulse Messenger keeps the Facebook business Page inbox off the personal chat screen.
assert.doesNotMatch(app,/data-chat-meta-page|Facebook Page inbox/);
assert.ok(!js.includes("metaPageRequest")&&!js.includes("nbl-meta-page-inbox"),"Business Page inbox must not ship in personal Messenger");
assert.ok(js.includes('searchParams.get("dm")'),"Pulse member message link handoff lost");
assert.ok(js.includes("const suggested=pulseMessageIntent()"),"Pulse suggested recipient lost");
assert.ok(js.includes("Press Open to start the private conversation"),"Explicit member action required");
assert.ok(!js.includes('action:"direct",handle:suggested'),"A link must never auto-create a private conversation");
assert.ok(app.includes('href="/pulse/"'),"Pulse navigation lost");
assert.match(app,/Pulse Connect/);
assert.equal(manifest.name,"Pulse Connect");
console.log("PASS: Pulse Connect independent app, direct social runtime, protected University, and legacy routing and authentic early-member invites and customer phone alerts preserved without Founder controls.");

const callPage=read("messenger/call.html"), callJs=read("messenger/call.mjs");
assert.match(app,/data-chat-video-call hidden/);
assert.match(js,/async function startVideoCall\(\)/);
assert.match(js,/action:"start",threadId/);
assert.doesNotMatch(js,/action:"send",threadId,message:"NBL video call invitation: "/);
assert.match(js,/callerUrl\.searchParams\.set\("outgoing","1"\)/);
assert.match(js,/incomingRingTimer=setInterval/);
assert.match(sw,/action:"decline",title:"Decline"/);
assert.match(read("messenger/call.mjs"),/params\.get\("decline"\)==="1"/);
assert.match(js,/IS_CALL_ID/);
assert.match(callPage,/id="microphone"/);
assert.match(callPage,/id="camera"/);
assert.match(callPage,/id="leave"/);
for(const [source,fragment,message] of [
  [js,'linkedOwner===state.clerk?.user?.id',"Device alerts must be account-bound"],
  [js,'if(enabled)await pushApi({action:"push_subscribe"',"Opted-in devices must re-register"],
  [js,'if(created)await sub.unsubscribe()',"A failed registration must preserve existing subscriptions"],
  [js,'Video call invitation expired.',"Expired call invitations cannot appear active"],
  [js,'const atBottom=area.scrollHeight',"History position should be preserved"],
  [callJs,'try{await attemptCall.camera.enable();}catch{cameraReady=false;}',"Camera permissions cannot prevent joining"],
  [callJs,'try{await attemptCall.microphone.enable();}catch{microphoneReady=false;}',"Mic permissions cannot prevent joining"]
])assert.ok(source.includes(fragment),message);
// Video and audio can connect separately; both participants must get a DOM-mounted tile.
assert.match(callJs,/video\.muted=true/,"Both remote and local video elements must allow mobile autoplay");
assert.doesNotMatch(callJs,/call\.trackElementVisibility\(/,"Private calls must not cull offscreen remote video");
assert.doesNotMatch(callJs,/call\.setViewport\(/,"No viewport culling of a private call on mobile");
assert.match(callJs,/function updateCameraHint\(/,"Show if the other camera is actually publishing");
assert.match(callJs,/participant\.videoStream\?\.getVideoTracks/,"Track-state awareness for remote camera");
assert.match(callJs,/call\.bindVideoElement\(video,p\.sessionId,"videoTrack"\)/,"Video element needs Stream media binding");
assert.match(callJs,/call\.bindAudioElement\(audio,p\.sessionId,"audioTrack"\)/,"Keep remote sound on a separate audio element");
assert.match(callJs,/video\.addEventListener\("playing"/,"Camera loading hint should clear when picture plays");
const renderBody=callJs.slice(callJs.indexOf("function renderParticipants("),callJs.indexOf("\nasync function leave()"));
assert.ok(renderBody.indexOf("area.append(wrapper);")>=0
  &&renderBody.indexOf("area.append(wrapper);")<renderBody.indexOf('call.bindVideoElement(video,p.sessionId,"videoTrack")'),
 "Stream video must be mounted on the page BEFORE it is bound");
assert.match(callPage,/call\.mjs\?v=20261226-owner-bound-media/,"Call must load the fixed JS asset");
assert.match(callPage,/call-skin\.css\?v=20261113-video-render/,"Call must load the loading-state CSS");
assert.match(callJs,/videoRequest\("join"\)/);
const callBoot=callJs.split("async function boot(){")[1].split('$("#join").addEventListener')[0];
assert.doesNotMatch(callBoot,/\bjoin\s*\(/,"Opening an outgoing call must not begin microphone or camera capture before an explicit gesture");
assert.match(callJs,/function endReceiptConfirmed\(result\)\{return result\?\.ok===true&&result\?\.ended===true;\}/,"End/decline must require the exact successful NBL receipt");
assert.match(callJs,/const PRIVATE_CALL_TYPE="nbl_private"/);
assert.match(callJs,/access\.callType!==PRIVATE_CALL_TYPE/);
assert.match(callJs,/assertCallScope\(version,attemptClient,attemptCall\);\s*mediaWarning=/,"Recheck same account/session before provider join");
assert.match(callJs,/await attemptCall\.join\(\{create:false\}\);\s*assertCallScope\(version,attemptClient,attemptCall\)/,"Late join cannot reactivate a retired account");
assert.match(callJs,/attemptClient\.call\(PRIVATE_CALL_TYPE,callId\)/);
assert.doesNotMatch(callJs,/(?:client|attemptClient)\.call\(access\.callType,callId\)|(?:client|attemptClient)\.call\("default"/);
assert.match(callPage,/NBL Private · Member-only video/);
assert.match(callPage,/call\.mjs\?v=20261226-owner-bound-media/);
assert.doesNotMatch(js,/STREAM_API_SECRET|VIDEO_SECRET/);
console.log("PASS: Pulse Connect draft video invitation uses direct chats and secured call service.");

// Messenger safety extensions: iPhone install instructions and user-gesture sound recovery.
assert.match(js,/function needsIphoneHomeScreen\(\)/);
assert.match(js,/navigator\.standalone===true/);
assert.match(js,/Add to Home Screen/);
assert.match(app,/apple-touch-icon/);
assert.match(app,/app\.js\?v=20261224-real-phone-push/);
assert.match(callPage,/id="callSound"/);
assert.match(callJs,/async function enableRemoteSound\(\)/);
assert.match(callJs,/await audio\.play\(\)/);
assert.match(callJs,/callSound"\)\.addEventListener/);

const social=read("supabase/functions/nbl-social/index.ts");
const push=read("supabase/functions/nbl-messenger-push/index.ts");
const nicknameMigration=read("supabase/migrations/20261120_nbl_messenger_contact_nicknames.sql");
assert.match(nicknameMigration,/add column if not exists contact_nickname/);
assert.match(social,/action==="contact_nickname"/);
assert.match(social,/eq\("clerk_user_id",me\.userId\)/);
assert.match(social,/contactNickname:clean\(own\.contact_nickname,48\)/);
assert.match(push,/privateNicknames\.get\(member\)/);
assert.match(push,/const title=callId\?"Incoming NBL video call"/);
assert.match(push,/NBLMember\[a-f0-9\]/);
// Server parity: the website copy of nbl-messenger-push must implement every
// action the live frontend calls, or a redeploy from this repo silently
// breaks phone notification test + Pulse Live alerts (Dec 24 drift).
for(const action of ['push_test','live_alert_status','live_alert_set','live_deliver']){
  assert.ok(push.includes('action==="'+action+'"'), `Push server action lost: ${action}`);
}
assert.match(push,/\.eq\("endpoint",endpoint\)\.eq\("clerk_user_id",me\.id\)\.eq\("enabled",true\)/);
assert.match(push,/last_test_at\.is\.null,last_test_at\.lt/);
assert.match(push,/previous\.data\.clerk_user_id!==me\.id/);
const pushTestMigration=read("supabase/migrations/20261224074802_nbl_messenger_web_push_test_cooldown.sql");
assert.match(pushTestMigration,/ADD COLUMN IF NOT EXISTS last_test_at/);
assert.match(app,/data-chat-rename/);
assert.match(js,/action:"contact_nickname"/);
assert.match(js,/row\.contactNickname/);


// Each member can select first-party original NBL audio independently on this
// device. Browser background notification sounds remain device-controlled.
const soundCatalog=JSON.parse(read("messenger/sounds.json"));
const soundScript=read("messenger/sounds.js");
assert.equal(soundCatalog.sounds[0].id,"infinity");
assert.equal(soundCatalog.sounds[0].url,"/assets/sounds/nbl-infinity.mp3");
assert.match(app,/data-chat-sound-choice/);
assert.match(app,/data-chat-sound-preview/);
assert.match(app,/data-chat-sound-muted/);
assert.match(app,/sounds\.js\?v=20261120-sound-library/);
assert.match(js,/NBLMessengerSounds\?\.play\("call"\)/);
assert.match(js,/NBLMessengerSounds\?\.play\("message"\)/);
assert.match(js,/NBLMessengerSounds\?\.setUser\(userId\)/);
assert.match(js,/loadMessengerSounds\(userId,generation\)/);
assert.match(soundScript,/nbl-messenger-sounds-v1:/);
assert.match(soundScript,/VALID_FILE/);
assert.match(soundScript,/selected,muted/);
assert.doesNotMatch(soundScript,/AudioContext\(\)|new Notification\(/);
console.log("PASS: Per-account Messenger sound settings use NBL original files, no private data or background-audio claim.");

// The actual gesture is exercised in the existing mobile Chromium browser suite.
const mobileSkin=read("messenger/messenger-skin.css");
assert.match(mobileSkin,/\.chat-app:not\(\.chat-open\) \.sidebar\{\s*height:auto;min-height:0;max-height:none;overflow:visible;\s*overscroll-behavior:auto;touch-action:auto/);
assert.match(mobileSkin,/\.chat-app\.chat-open \.messages\{[\s\S]*?overflow:visible;overscroll-behavior:auto;touch-action:auto/);
assert.match(mobileSkin,/\.chat-app\.chat-open \.composer\{\s*position:sticky;bottom:0/);
assert.match(js,/nearPageBottom=mobilePage/);
assert.doesNotMatch(app,/user-scalable=no|maximum-scale=1(?:[,"]|$)/);

assert.match(js,/message\.sender\?\.userId===actor/,"Own-message controls use verified sender");
assert.match(js,/action:"delete_message",messageId:message.id,threadId/);
assert.match(js,/result\.deleted!==true/);
assert.match(js,/removedOwnMessages\.clear\(\)/);
