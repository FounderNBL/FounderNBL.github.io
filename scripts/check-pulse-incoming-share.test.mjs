import test from "node:test";
import assert from "node:assert/strict";
import {readSharedBeat,validateSharedFile,sharedFileErrorMessage,SHARE_LIMITS} from "../pulse/share-intake.mjs";
import {readFileSync} from "node:fs";
test("Pulse registers link and file sharing",()=>{
 const manifest=JSON.parse(readFileSync(new URL("../pulse/manifest.webmanifest",import.meta.url)));
 assert.equal(manifest.share_target.action,"/pulse/share-target");
 assert.equal(manifest.share_target.method,"POST");
 assert.equal(manifest.share_target.enctype,"multipart/form-data");
 assert.equal(manifest.share_target.params.url,"share_url");
 assert.deepEqual(manifest.share_target.params.files,
  [{name:"shared_media",accept:["video/mp4","video/webm","image/jpeg","image/png","image/webp"]}]);
});
test("shared files validate against composer limits, fail closed",()=>{
 assert.deepEqual(validateSharedFile({type:"video/mp4",size:1024}),{ok:true,kind:"video"});
 assert.deepEqual(validateSharedFile({type:"image/png",size:1024}),{ok:true,kind:"image"});
 assert.equal(validateSharedFile({type:"video/mp4",size:SHARE_LIMITS.video+1}).reason,"too-large");
 assert.equal(validateSharedFile({type:"image/png",size:SHARE_LIMITS.image+1}).reason,"too-large");
 assert.equal(validateSharedFile({type:"video/quicktime",size:1024}).reason,"unsupported");
 assert.equal(validateSharedFile({type:"text/html",size:10}).reason,"unsupported");
 assert.equal(validateSharedFile(null).reason,"empty");
 assert.match(sharedFileErrorMessage("too-large"),/Nothing was posted/);
});
test("share worker intercepts only the share POST and never posts",()=>{
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 const sw=read("pulse/sw.js");
 assert.ok(sw.includes('url.pathname === "/pulse/share-target"'));
 assert.ok(sw.includes('event.request.method === "POST"'));
 assert.ok(!sw.includes("fetch(")); // no upload, no proxying, no caching shell
 const entry=read("pulse/redesign.mjs");
 assert.ok(entry.includes('navigator.serviceWorker.register("/pulse/sw.js",{scope:"/pulse/"})'));
 assert.ok(entry.includes("transfer.items.add(sharedFile)"));
 assert.ok(entry.includes('$("#videoShareRights").checked=false;'));
});
test("existing embed route receives a shared video",()=>{
 const result=readSharedBeat(new URLSearchParams({share_url:"https://www.youtube.com/watch?v=dQw4w9WgXcQ",share_title:"Video"}));
 assert.equal(result.video,"https://www.youtube.com/watch?v=dQw4w9WgXcQ");
 assert.equal(result.text,"Video");
});
test("unsupported platforms remain text, never arbitrary embeds",()=>{
 const result=readSharedBeat(new URLSearchParams({share_url:"https://www.tiktok.com/@example/video/123456789"}));
 assert.equal(result.video,"");
 assert.match(result.text,/tiktok/);
 assert.equal(readSharedBeat("?view=home"),null);
 assert.equal(readSharedBeat("?share_url=javascript:alert(1)").video,"");
});
test("incoming share never upgrades a normalized dot-segment path to an embed",()=>{
 const bad="https://www.threads.com/share/%2e./@bad/post/Df75NmboHQ_";
 const result=readSharedBeat(new URLSearchParams({share_url:bad,share_text:"check https://example.com/about"}));
 assert.equal(result.video,"");
 assert.ok(result.text.includes(bad)); // preserved as text, not a different post
});
test("ordinary valid native share text strips only the accepted embedded link",()=>{
 const share_url="https://www.threads.com/share/FQ88FtqTF";
 const got=readSharedBeat(new URLSearchParams({share_text:"Watch this "+share_url,share_url}));
 assert.deepEqual(got,{video:share_url,text:"Watch this"});
});

test("Pulse share uses the existing video module with no new required asset",()=>{
 const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
 for(const path of ["pulse/index.html","pulse/home/index.html"]){
  assert.ok(read(path).includes("/pulse/redesign.mjs?v=20261231-social-one"));
 }
 const entry=read("pulse/redesign.mjs");
 assert.ok(entry.includes('import("../messenger/social-video-connect.mjs?v=20261220-explicit-share")'));
 assert.ok(read("messenger/social-video-connect.mjs").includes('export function readSharedBeat'));
 assert.ok(read("pulse/share-intake.mjs").includes('../messenger/social-video-connect.mjs'));
 assert.ok(entry.includes('if(!app||app.hidden||!text||!link)return false;'));
 assert.ok(entry.includes('$("#videoShareRights").checked=false;'));
});

test("the explicit shared URL wins over an unrelated embed link in the caption",()=>{
 const original="https://www.tiktok.com/@example/video/123456789";
 const caption="Compare with https://www.youtube.com/watch?v=dQw4w9WgXcQ";
 const result=readSharedBeat(new URLSearchParams({share_url:original,share_text:caption}));
 assert.deepEqual(result,{video:"",text:caption+"\n"+original});
});
test("supported explicit and text-only mobile shares still select the right video",()=>{
 const selected="https://www.youtube.com/watch?v=dQw4w9WgXcQ";
 const other="https://www.threads.com/share/FQ88FtqTF";
 assert.deepEqual(readSharedBeat(new URLSearchParams({share_url:selected,share_text:other})),{video:selected,text:other});
 assert.equal(readSharedBeat(new URLSearchParams({share_text:"Watch "+selected})).video,selected);
 assert.equal(readSharedBeat(new URLSearchParams({share_url:"javascript:alert(1)",share_text:"Watch "+selected})).video,selected);
});
