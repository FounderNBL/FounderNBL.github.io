import test from "node:test";
import assert from "node:assert/strict";
import {readSharedBeat} from "../pulse/share-intake.mjs";
import {readFileSync} from "node:fs";
test("Pulse registers public link sharing",()=>{
 const manifest=JSON.parse(readFileSync(new URL("../pulse/manifest.webmanifest",import.meta.url)));
 assert.equal(manifest.share_target.action,"/pulse/");
 assert.equal(manifest.share_target.method,"GET");
 assert.equal(manifest.share_target.params.url,"share_url");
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
