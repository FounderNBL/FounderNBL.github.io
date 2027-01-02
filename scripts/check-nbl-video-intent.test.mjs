import test from "node:test";import assert from "node:assert/strict";import {videoQuote,videoAttempt,retainPendingVideo,pendingVideo,clearPendingVideo,definitelyNotSubmitted,selectedHistoryKind,confirmedVideoBody} from "../studio/nbl-video-intent.mjs";
const model={media_kind:"video",model_key:"grok_video15_lite_5",studio_credit_cost:15,reference_image_credit_cost:1};
test("exact quoted credits include a reference surcharge and reject invalid prices",()=>{
 assert.equal(videoQuote(model,false),15);assert.equal(videoQuote(model,true),16);
 assert.equal(videoQuote({...model,requires_start_image:true},false),null);
 for(const patch of [{studio_credit_cost:-1},{studio_credit_cost:"15"},{reference_image_credit_cost:1.5},{media_kind:"image"}])assert.equal(videoQuote({...model,...patch},true),null);
});
test("recover exact deterministic job ID without storing prompt or raw owner",async()=>{
 const owner="user_Fixture",rid="12345678-1234-4234-8234-123456789012";const a=await videoAttempt(owner,rid),b=await videoAttempt(owner,rid),c=await videoAttempt("user_Other",rid);
 assert.deepEqual(a,b);assert.notEqual(a.taskId,c.taskId);assert.notEqual(a.key,c.key);assert.equal(a.key.includes(owner),false);
 const map=new Map(),storage={setItem:(k,v)=>map.set(k,v),getItem:k=>map.get(k),removeItem:k=>map.delete(k)};
 retainPendingVideo(storage,a);assert.deepEqual(pendingVideo(storage,a.key),{requestId:rid,taskId:a.taskId});
 assert.equal(pendingVideo(storage,c.key),null);clearPendingVideo(storage,a.key,c.taskId);assert.ok(pendingVideo(storage,a.key));clearPendingVideo(storage,a.key,a.taskId);assert.equal(pendingVideo(storage,a.key),null);
 assert.equal(definitelyNotSubmitted("video_quote_changed"),true);assert.equal(definitelyNotSubmitted("submission_reconciliation_required"),false);assert.equal(definitelyNotSubmitted(undefined),false);
});
test("quote confirmation carries exact catalog credits and rights, not credentials",()=>{
 const b=confirmedVideoBody({modelKey:"grok_video15_lite_5",promptText:"a city",promptImage:"https://example.test/img.png",price:16,billingMode:"studio"});
 assert.deepEqual(b,{modelKey:"grok_video15_lite_5",promptText:"a city",promptImage:"https://example.test/img.png",confirmCatalogCredits:16,billingMode:"studio",rightsConfirmed:true});assert.throws(()=>confirmedVideoBody({modelKey:"x",promptText:"a",price:0,billingMode:"studio"}));assert.equal(selectedHistoryKind("?kind=video"),"video");assert.equal(selectedHistoryKind("?kind=video&kind=audio"),null);
});