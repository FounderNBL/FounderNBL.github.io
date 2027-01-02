import test from "node:test";import assert from "node:assert/strict";import {readFileSync} from "node:fs";import {createHash} from "node:crypto";import vm from "node:vm";
const entries=[
 ["you-hear-it-too","You hear it too.mp3",721272,"d56761c1398704be90e9c28ac5a84b88cfa885b10bf562d9b73b957e7292b331"],
 ["still-walking","Still Walking Again .mp3",721270,"220997d10c274ca85186acf084338df8543c3b2dcf4f7147d8f90a445826421d"]
];
test("only the exact physically clipped previews occupy the two historical public paths",()=>{
 const ctx={window:{}};vm.runInNewContext(readFileSync(new URL("../studio/catalog.js",import.meta.url),"utf8"),ctx);
 for(const [id,path,size,hash] of entries){
  const file=readFileSync(new URL("../"+encodeURIComponent(path),import.meta.url));
  assert.equal(file.length,size);assert.equal(createHash("sha256").update(file).digest("hex"),hash);
  const t=ctx.window.NBL_TRACKS.find(x=>x.id===id);
  assert.equal(t.previewDurationSeconds,45);assert.equal(t.previewSeconds,0);
  assert.equal(decodeURIComponent(t.audio.split("?")[0]),"../"+path);
  assert.equal(t.downloadAsset,undefined,"private registration is not released yet");
 }
});
