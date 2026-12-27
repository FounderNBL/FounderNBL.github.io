import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
test("Still recommends Muse 2 only if catalog contains it; legacy remains",()=>{
 const s=read("studio/still-production.js");
 const fragment=s.match(/\.filter\(m=>m\.media_kind==="image"\)\.sort\(\(a,b\)=>[^;]+\)/)?.[0];
 assert.ok(fragment);
 const order=new Function("rows","return rows"+fragment);
 assert.deepEqual(order([{model_key:"muse_image",media_kind:"image"},{model_key:"muse_image_2_1600",media_kind:"image"},{model_key:"seedream5_lite_2k",media_kind:"image"},{model_key:"video",media_kind:"video"}]).map(m=>m.model_key),["muse_image_2_1600","muse_image","seedream5_lite_2k"]);
 assert.deepEqual(order([{model_key:"seedream5_lite_2k",media_kind:"image"}]).map(m=>m.model_key),["seedream5_lite_2k"]);
 assert.match(s,/Founder · 1 provider credit/);
});
test("Video reference label distinguishes guidance from first frame with explicit cost",()=>{
 const s=read("studio/creator.js"), f=s.slice(s.indexOf("  function updateControls() {"),s.indexOf("  function renderModels()"));
 let model={model_key:"muse_video_2_5",duration_seconds:5,studio_credit_cost:40,metadata:{referenceRole:"guide",priceLabel:"40 NBL Studios Credits / 5 sec"}};
 const label={textContent:""},els={cost:{},imageUrl:{},modelInfo:{},createButton:{}};
 const fn=new Function("ctx", "const {els,selectedModel,priceFor,document}=ctx;let creating=false,token='fixture',accessKnown=true,founder=true,wallet=null;function setStatus(){};"+f+";return updateControls()");
 fn({els,selectedModel:()=>model,priceFor:m=>m.studio_credit_cost,document:{querySelector:()=>label}});
 assert.match(label.textContent,/guides the scene/);assert.match(els.modelInfo.textContent,/40 provider credits/);
 model={model_key:"grok_video15_lite_5",studio_credit_cost:15};
 fn({els,selectedModel:()=>model,priceFor:m=>m.studio_credit_cost,document:{querySelector:()=>label}});
 assert.match(label.textContent,/Starting image URL/);assert.doesNotMatch(els.modelInfo.textContent,/40 provider credits/);
});
test("Both exact cache pins refer to revised scripts",()=>{
 assert.match(read("still.html"),/still-production\.js\?v=20261227-muse-quality/);
 assert.match(read("studio/creator.html"),/creator\.js\?v=20261227-muse-quality/);
});
