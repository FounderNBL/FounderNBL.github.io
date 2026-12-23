import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const html=read("pulse/index.html");
const view=read("pulse/redesign.mjs");
const hq=read("pulse/my-pulse.mjs");
const css=read("pulse/my-pulse.css");
const account=read("account.html");
test("My Pulse is an existing-auth PRIVATE Pulse view, with an account shortcut",()=>{
  assert.match(html,/<section id="socialApp" hidden/);
  const appStart=html.indexOf('<section id="socialApp" hidden');
  const hqStart=html.indexOf('<section id="myPulseView"');
  const appEnd=html.indexOf('</main>',appStart);
  assert.ok(appStart<hqStart&&hqStart<appEnd,"Private HQ must be inside auth-gated socialApp");
  assert.match(html,/id="myPulseView"[^>]*hidden/);
  assert.match(view,/show\(\$\("#myPulseView"\), view === "mypulse"\)/);
  assert.match(view,/view === "mypulse" \|\| view === "watch"\) \{/);
  assert.match(view,/params\.get\("view"\) === "mypulse"/);
  assert.match(account,/id="accountMyPulseShortcut"/);
  assert.match(account,/href="\/pulse\/\?view=mypulse"/);
  assert.match(html,/id="pulseMyPulseTop" data-view="mypulse"/);
  assert.match(html,/class="pulse-mobile-more"/);
  assert.match(html,/data-view="mypulse">My Pulse/);
  assert.match(css,/#myPulseView\[hidden\]\{display:none!important\}/);
  assert.match(css,/@media\(max-width:760px\)/);
});
test("My Pulse reuses LIVE member features, not mock copies",()=>{
  for(const id of ["pulseComposerTriggerBtn","pulseUnifiedInboxNav","psOpenMenu","psOpenProfile","pulseMyBeatsNav","identityHandle","identityAvatar"]){
    assert.ok(html.includes('id="'+id+'"'),"Missing actual Pulse source control: "+id);
    assert.ok(hq.includes("#"+id),"Private HQ must reuse real "+id);
  }
  for(const endpoint of ["/messenger/#gmail","/account.html#nblConnectCard","/pulse/publish.html","/still.html"]){
    assert.ok(html.includes('href="'+endpoint+'"'),"Missing existing service path: "+endpoint);
  }
  assert.match(hq,/openComposer\(\)/);
  assert.match(hq,/openInbox\(\)/);
  assert.match(hq,/openStudio\("post"\)/);
  assert.match(hq,/location\.assign\("\/messenger\/"\)/);
  assert.doesNotMatch(hq,/\bfetch\s*\(|\bXMLHttpRequest\b|\bWebSocket\b/);
  assert.doesNotMatch(hq,/\b(?:sessionStorage|localStorage|indexedDB)\b/);
});
test("Nova guides route to free help and cannot call a model, send, or change permissions",()=>{
 assert.match(hq,/location\.assign\("\/pulse\/guide.html#nova"\)/);
 assert.doesNotMatch(hq,/nbl-beans-input|requestSubmit\(|\.submit\(|mountBeansPermissions|nbl-core\/chat/);
 assert.match(html,/No inbox access, sending, paid media or auto-publishing/);
 assert.match(html,/No assistant permissions are changed here/);
 assert.match(html,/Gmail is available only after its separate authorization/);
 assert.doesNotMatch(html,/My Pulse sends for you automatically|Auto-posting enabled/);
 assert.match(read("pulse/guide.html"),/id="nova"/);
});
test("No duplicate IDs and existing Pulse transport controls untouched",()=>{
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(const id of ["postForm","postText","postMedia","pulseLiveGoLive","pulseLiveEnd","feedItems","pulseStudiosDialog","pulseComposerSheet"]){
    assert.ok(ids.includes(id),"Original Pulse feature missing: "+id);
  }
  assert.match(html,/my-pulse\.mjs\?v=20261223-nova-guide/);
  assert.match(html,/my-pulse\.css\?v=20261205-mobile-exact-v1/);
});

test("Approved My Pulse layout uses live state rather than prototype simulations",()=>{assert.match(html,/id="mpx-view-home"/);assert.match(html,/class="tabbar"/);assert.match(html,/data-my-pulse-connection="instagram"/);assert.match(hq,/mirrorStatuses\(results,Date\.now\(\)\)/);assert.match(hq,/statusMount\.refresh\(\)/);assert.match(hq,/filterInbox\(/);assert.doesNotMatch(html,/data-acct="(?:ig|fb|tt|gm|studios)"/);assert.doesNotMatch(hq,/var CONN\s*=|beansState\s*=/);assert.match(css,/#myPulseView \.tabbar/);});

test("Nova visual shell links to the real existing account connection controls, no legacy assistant permission editor",()=>{const visual=read("pulse/my-pulse/index.html");assert.match(visual,/href="\/account.html#nblConnectCard">Manage connections/);assert.match(account,/id="nblConnectCard"/);assert.doesNotMatch(visual,/>Manage permissions<\/a>/);});
