import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
import * as core from "../studio/nbl-music-playback-core.mjs";
import {mountMusicInsights} from "../studio/nbl-music-insights.mjs";
import {musicAssetKey,requestMusicDownload} from "../studio/nbl-music-member-download.mjs";
const source=readFileSync(new URL("../studio/player.js",import.meta.url),"utf8").replace(/^import[^\n]*\n/gm,"");
class Element {
 constructor(tag="div"){this.tag=tag;this.children=[];this.dataset={};this.style={};this.attrs={};this.hidden=false;this.value="";this.listeners={};this.paused=true;this.duration=120;this.currentTime=0;this.clientWidth=500;this.clientHeight=300;this.classList={toggle(){},add(){},remove(){}}}
 set textContent(v){this.text=String(v)}get textContent(){return this.text||""}
 set innerHTML(v){if(v!=="")throw Error("Unexpected HTML injection");this.children=[]}
 addEventListener(n,fn){(this.listeners[n]??=[]).push(fn)}
 dispatch(n,extra={}){for(const fn of this.listeners[n]||[])fn({currentTarget:this,preventDefault(){},...extra})}
 append(...items){this.children.push(...items)}
 appendChild(item){this.children.push(item)}
 replaceChildren(...items){this.children=items;if(this.tag==="select")this.value=this.children[0]?.value||""}
 querySelectorAll(s){return this.children.flatMap(c=>[...(s===".track-row"&&c.className==="track-row"?[c]:[]),...c.querySelectorAll(s)])}
 setAttribute(k,v){this.attrs[k]=v}
 removeAttribute(k){delete this[k]}
 load(){}
 pause(){this.paused=true;this.dispatch("pause")}
 async play(){this.paused=false;this.dispatch("play")}
 getContext(){return {clearRect(){},createRadialGradient:()=>({addColorStop(){}}),createLinearGradient:()=>({addColorStop(){}}),fillRect(){},beginPath(){},arc(){},stroke(){},setTransform(){}}}
}
function fixture(storage={}){
 const ids=["audio","trackVideo","coverArt","visualStage","visualizer","playButton","prevButton","nextButton","seek","volume","currentTime","duration","trackTitle","trackArtist","nowLabel","previewNotice","purchaseButton","downloadButton","trackDetails","detailsButton","trackDetailsDescription","trackFacts","trackList","musicSearch","playlistFilter","favoriteButton","queuePanel","queueList","shuffleButton","repeatButton","queueButton","playlistForm","playlistName","playListButton","saveTarget"];
 const el=Object.fromEntries(ids.map(id=>[id,new Element(id==="playlistFilter"||id==="saveTarget"?"select":"div")]));
 const tracks=[{id:"one",title:"Song One",artist:"NBL",cover:"../one.png",audio:"../one.mp3",previewSeconds:0},{id:"two",title:"Song Two",artist:"SHIA",cover:"../two.png",audio:"../two.mp3",previewSeconds:0}];
 const document={getElementById:id=>el[id],createElement:t=>new Element(t),addEventListener(){},hidden:false};
 const window={NBL_TRACKS:tracks,devicePixelRatio:1,location:{search:""},matchMedia:()=>({matches:true}),addEventListener(){}};
 const location={href:"https://newbeansland.org/studio/",origin:"https://newbeansland.org"};
 function Option(text,value){this.text=text;this.value=value;}
 vm.runInNewContext(source,{...core,musicAssetKey,requestMusicDownload,fmt:core.musicTime,mountMusicInsights:()=>({reset(){},replayIfEnded(){}}),window,document,location,URL,URLSearchParams,Option,navigator:{},localStorage:{getItem:k=>storage[k]||null,setItem:(k,v)=>storage[k]=v},requestAnimationFrame:()=>1,cancelAnimationFrame(){},console});
 return {el,storage,tracks};
}
const tick=()=>new Promise(r=>setImmediate(r));
test("website opens paused, searches, favorites and restores local list",async()=>{
 const f=fixture(),e=f.el;
 assert.equal(e.audio.paused,true);assert.equal(e.trackTitle.textContent,"Song One");assert.equal(e.downloadButton.disabled,true);assert.equal(e.downloadButton.href,undefined);
 e.musicSearch.value="SHIA";e.musicSearch.dispatch("input");
 assert.equal(e.trackList.children.length,1);assert.equal(e.trackList.children[0].children[0].dataset.trackId,"two");
 e.trackList.children[0].children[0].dispatch("click");await tick();
 assert.equal(e.trackTitle.textContent,"Song Two");assert.equal(e.audio.paused,false);
 e.favoriteButton.dispatch("click");
 const restored=fixture(f.storage);restored.el.playlistFilter.value="favorites";restored.el.playlistFilter.dispatch("change");
 assert.equal(restored.el.trackList.children[0].children[0].dataset.trackId,"two");
});
test("website can create a playlist, queue songs, stop at the end and repeat all",async()=>{
 const {el:e}=fixture();
 e.playlistName.value="Road";e.playlistForm.dispatch("submit");
 assert(e.saveTarget.value.startsWith("list-"));
 e.trackList.children[0].children[1].dispatch("click");e.trackList.children[1].children[1].dispatch("click");
 e.playlistFilter.value=e.saveTarget.value;e.playlistFilter.dispatch("change");e.playListButton.dispatch("click");await tick();
 assert.equal(e.trackTitle.textContent,"Song One");
 e.audio.dispatch("ended");await tick();assert.equal(e.trackTitle.textContent,"Song Two");
 e.audio.dispatch("ended");await tick();assert.equal(e.audio.paused,true);
 e.repeatButton.dispatch("click");e.audio.dispatch("ended");await tick();assert.equal(e.trackTitle.textContent,"Song One");
});
