import assert from "node:assert/strict";
import test from "node:test";
import {createListenMeter,mountMusicInsights} from "../studio/nbl-music-insights.mjs";
test("count only real elapsed media time, once per playback, not seeking or paused time",()=>{
 const events=[];const meter=createListenMeter((name,id)=>events.push([name,id]));
 meter.reset("song-one");meter.sample(0,0);meter.sample(120,1000);assert.equal(meter.state().seconds,0);
 meter.interrupt();for(let i=0;i<=31;i++)meter.sample(i,i*1000);
 assert.deepEqual(events,[["nbl_music_preview_started","song-one"],["nbl_music_preview_30s","song-one"]]);
 meter.interrupt();meter.sample(50,65000,false);meter.end(100);assert.equal(events.length,2);
 meter.reset("song-one");for(let i=0;i<=31;i++)meter.sample(i,i*1000);meter.end(31);meter.end(31);
 assert.equal(events.filter(e=>e[0]==="nbl_music_preview_completed").length,1);
});
test("no Google requests or events until explicit consent; opt out suppresses subsequent events",()=>{
 const element=()=>({hidden:false,textContent:"",handlers:{},addEventListener(n,f){this.handlers[n]=f;}});const on=element(),off=element(),status=element(),audio={...element(),currentTime:0,duration:100,readyState:4,paused:false,seeking:false};
 let script=null,wall=0;const data=new Map();const win={localStorage:{setItem:(k,v)=>data.set(k,v),getItem:k=>data.get(k),removeItem:k=>data.delete(k)}};
 const doc={getElementById:id=>({musicInsightsEnable:on,musicInsightsDisable:off,musicInsightsStatus:status})[id],head:{appendChild:x=>script=x},createElement:()=>({})};
 const handle=mountMusicInsights({audio,catalogIds:["song-one"],doc,win,now:()=>wall});
 handle.reset("song-one");audio.handlers.timeupdate();assert.equal(script,null);assert.equal(win.dataLayer,undefined);
 on.handlers.click();assert.match(script.src,/googletagmanager/);script.onload();for(let i=0;i<=31;i++){audio.currentTime=i;wall=i*1000;audio.handlers.timeupdate();}
 let events=win.dataLayer.filter(e=>e[0]==="event");assert.equal(events.length,2);assert.deepEqual(events[1][2],{nbl_surface:"music_web",nbl_track_id:"song-one"});
 off.handlers.click();handle.reset("song-one");for(let i=0;i<=31;i++){audio.currentTime=i;wall=i*1000;audio.handlers.timeupdate();}assert.equal(win.dataLayer.filter(e=>e[0]==="event").length,2);
});
