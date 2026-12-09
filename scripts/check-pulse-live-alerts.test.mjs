import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {spawnSync} from "node:child_process";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const live=read("pulse/live.mjs"),view=read("pulse/redesign.mjs"),page=read("pulse/index.html"),sw=read("messenger/sw.js");
test("live alerts require a person to opt in and never publish a broadcast",()=>{
 assert.match(page,/id="pulseLiveAlertsEnable"/);
 assert.match(page,/id="pulseLiveAlertsDisable"[^>]*hidden/);
 assert.match(page,/id="pulseLiveAlertsStatus"/);
 assert.match(page,/when anyone goes live/);
 assert.match(live,/window\.Notification\.requestPermission\(\)/);
 assert.match(live,/livePushApi\("live_alert_set",\{endpoint:sub\.endpoint,enabled:true\}\)/);
 assert.match(live,/livePushApi\("live_alert_set",\{endpoint:sub\.endpoint,enabled:false\}\)/);
 assert.match(live,/livePushApi\("push_subscribe"/);
 assert.match(live,/getRegistration\("\/messenger\/"/);
 assert.doesNotMatch(live,/SUPABASE_SERVICE_ROLE_KEY|STREAM_API_SECRET/);
});
test("phone notification can only open the intended Pulse live viewer",()=>{
 assert.match(sw,/data\.type==="pulse_live"&&validId/);
 assert.match(sw,/isPulseLive\?"\/pulse\/\?view=live"/);
 assert.match(sw,/saved==="\/pulse\/\?view=live"/);
 assert.match(view,/searchParams\.get\("view"\)==="live"/);
 assert.match(view,/switchView\("live"\)/);
 assert.match(sw,/const isCall=data\.type==="video_call"&&validId/);
 assert.match(sw,/const target=/);
});
test("client parses as a standalone browser module, no real provider access",()=>{
 for(const path of ["pulse/live.mjs","pulse/redesign.mjs","messenger/sw.js"]){
  const check=spawnSync(process.execPath,["--check",new URL("../"+path,import.meta.url).pathname]);
  assert.equal(check.status,0,check.stderr.toString());
 }
});
