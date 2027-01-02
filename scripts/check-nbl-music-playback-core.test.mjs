import test from "node:test";
import assert from "node:assert/strict";
import {queueForSelection,stepMusicQueue,musicMatches,musicTime,releaseFacts,normalizeWebLists,nextRepeat} from "../studio/nbl-music-playback-core.mjs";
test("queue and repeat stop, wrap and repeat exactly as chosen",()=>{
 const ids=["a","b","c"];
 assert.deepEqual(queueForSelection(ids,"b"),ids);
 assert.equal(stepMusicQueue(ids,"c",{auto:true}),null);
 assert.equal(stepMusicQueue(ids,"c",{repeat:"all",auto:true}),"a");
 assert.equal(stepMusicQueue(ids,"a",{repeat:"all",back:true}),"c");
 assert.equal(stepMusicQueue(ids,"b",{repeat:"one",auto:true}),"b");
 assert.equal(stepMusicQueue(ids,"b",{repeat:"one"}),"c");
 assert.equal(stepMusicQueue(ids,"absent"),null);
 assert.equal(nextRepeat(nextRepeat(nextRepeat("off"))),"off");
});
test("shuffled queue visits every available ID once and starts with chosen song",()=>{
 const q=queueForSelection(["a","b","a","c","d"],"b",true,()=>0);
 assert.equal(q[0],"b");assert.deepEqual([...q].sort(),["a","b","c","d"]);
 assert.equal(stepMusicQueue(q,q[0]),q[1]);assert.equal(stepMusicQueue(q,q.at(-1)),null);
});
test("search, formatting, and credits never invent data",()=>{
 assert(musicMatches({title:"Still Walking",artist:"JMELO"},"jmeLo"));
 assert(!musicMatches({title:"Still Walking"},"other"));
 assert.equal(musicTime(Infinity),"0:00");assert.equal(musicTime(65.4),"1:05");
 assert.equal(releaseFacts({title:"Song"}).find(([k])=>k==="Publisher")[1],"Not listed");
});
test("saved web playlists are local, bounded and restricted to known IDs",()=>{
 const result=normalizeWebLists([{id:"favorites",name:"Favorites",trackIds:["a","a","bad"]},{id:"favorites",name:"spoof",trackIds:["b"]},{id:"x-invalid/",name:"bad"}],["a","b"]);
 assert.deepEqual(result,[{id:"favorites",name:"Favorites",trackIds:["a"]}]);
 assert.equal(normalizeWebLists(null,[])[0].id,"favorites");
});
