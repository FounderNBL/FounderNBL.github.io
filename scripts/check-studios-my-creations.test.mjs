import test from "node:test";import assert from "node:assert/strict";import {creationRequest,outputLink,displayBalance,historyFocusId,outputActions} from "../studio/my-creations.mjs";
test("history calls only existing wallet and recovery, not generation",async()=>{let n=0;const f=async(url,req)=>{n++;assert.match(url,/nbl-studios$/);assert.equal(req.headers.authorization,"Bearer test");assert.deepEqual(JSON.parse(req.body),{offset:0,action:"my_creations"});return new Response(JSON.stringify({ok:true,jobs:[]}));};await creationRequest("test","my_creations",{offset:0},f);await assert.rejects(creationRequest("test","google_generate",{},f));await assert.rejects(creationRequest("","wallet",{},f));assert.equal(n,1);});
test("private Google output validation and honest balance",()=>{const job={modelKey:"google_veo_lite"};assert.match(outputLink(job,"https://tvypdakofcrlvnwporhh.supabase.co/storage/v1/object/sign/nbl-studios-google-private/video.mp4?token=x"),/^https:/);for(const u of ["https://example.com/video","javascript:alert(1)","https://tvypdakofcrlvnwporhh.supabase.co/storage/v1/object/public/nbl-studios-google-private/video.mp4"])assert.throws(()=>outputLink(job,u));assert.equal(displayBalance({balanceCredits:0}),"0");assert.equal(displayBalance({}),"Unavailable");assert.equal(displayBalance({balanceCredits:12}),"12");});
test("a gallery deep link only parses one UUID and never becomes a storage URL",()=>{
 const id="a532c571-2b67-42c1-96af-186ceada26a3";
 assert.equal(historyFocusId("?job="+id.toUpperCase()),id);
 for(const s of ["","?job=https://example.com","?job="+id+"&job="+id,"?job=../video.mp4"])assert.equal(historyFocusId(s),null);
});
test("gallery playback and private download use the same existing signed object",()=>{
 const job={modelKey:"google_veo_lite",kind:"video"};
 const url="https://tvypdakofcrlvnwporhh.supabase.co/storage/v1/object/sign/nbl-studios-google-private/video.mp4?token=opaque";
 const links=outputActions(job,url);
 assert.equal(links.playback,url);
 const download=new URL(links.download);
 assert.equal(download.pathname,new URL(url).pathname);
 assert.equal(download.searchParams.get("token"),"opaque");
 assert.equal(download.searchParams.get("download"),"nbl-studios-video.mp4");
 assert.throws(()=>outputActions(job,url.replace("?token=opaque","")));
 assert.throws(()=>outputActions(job,url+"&token=another"));
 assert.throws(()=>outputActions(job,url.replace("/sign/","/public/")));
 assert.equal(outputActions({modelKey:"runway",kind:"video"},"https://example.com/video").download,null);
});
