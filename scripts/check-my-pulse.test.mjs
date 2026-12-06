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
  assert.match(view,/view === "mypulse"\) \{/);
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
test("Beans help is per-request and never auto posts, sends or reads",()=>{
  assert.match(hq,/panel\.querySelector\("#nbl-beans-input"\)/);
  assert.match(hq,/input\.value=prompt/);
  assert.match(hq,/input\.dispatchEvent\(new Event\("input"/);
  assert.doesNotMatch(hq,/requestSubmit\(|\.submit\(|\.dispatchEvent\(new Event\("submit"/);
  assert.match(html,/Gmail is available only after its separate authorization/);
  assert.match(html,/Opening Beans here does not grant inbox access/);
  assert.match(html,/approval-based automation requires a supported authorized service/i);
  assert.doesNotMatch(html,/My Pulse sends for you automatically|Auto-posting enabled/);
});
test("No duplicate IDs and existing Pulse transport controls untouched",()=>{
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size);
  for(const id of ["postForm","postText","postMedia","pulseLiveGoLive","pulseLiveEnd","feedItems","pulseStudiosDialog","pulseComposerSheet"]){
    assert.ok(ids.includes(id),"Original Pulse feature missing: "+id);
  }
  assert.match(html,/my-pulse\.mjs\?v=20261205-mobile-exact-v1/);
  assert.match(html,/my-pulse\.css\?v=20261205-mobile-exact-v1/);
});

test("Approved My Pulse layout uses live state rather than prototype simulations",()=>{assert.match(html,/id="mpx-view-home"/);assert.match(html,/class="tabbar"/);assert.match(html,/data-my-pulse-connection="instagram"/);assert.match(hq,/mirrorStatuses\(results,Date\.now\(\)\)/);assert.match(hq,/statusMount\.refresh\(\)/);assert.match(hq,/filterInbox\(/);assert.doesNotMatch(html,/data-acct="(?:ig|fb|tt|gm|studios)"/);assert.doesNotMatch(hq,/var CONN\s*=|beansState\s*=/);assert.match(css,/#myPulseView \.tabbar/);});
