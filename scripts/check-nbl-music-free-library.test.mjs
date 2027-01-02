import {test} from "node:test";
import assert from "node:assert/strict";
import {existsSync,readFileSync} from "node:fs";
import vm from "node:vm";

const read=path=>readFileSync(new URL("../"+path,import.meta.url),"utf8");
const header=read("nbl-world-header.js");
const music=read("studio/index.html");
const catalog=read("studio/catalog.js");
const player=read("studio/player.js");

const catalogSandbox={window:{}};
vm.runInNewContext(catalog,catalogSandbox,{filename:"studio/catalog.js"});
const tracks=catalogSandbox.window.NBL_TRACKS;

test("Grey and People remain reachable only through existing hidden Beans side menu",()=>{
  assert.doesNotMatch(header,/<nav aria-label="NBL conversations" style=/);
  const drawer=header.slice(header.indexOf('<aside class="nbl-chat-drawer"'),header.indexOf('</aside>')+8);
  assert.match(drawer,/href="\/campus\.html#grey"/);
  assert.match(drawer,/href="\/chat\.html"/);
  assert.match(drawer,/href="\/privacy\.html"/);
  assert.match(header,/data-nbl-chat-drawer-toggle/);
  assert.match(header,/data-nbl-beans-disclaimer/);
  assert.match(header,/beansDisclaimerTimer=window\.setTimeout/);
  assert.match(header,/beansDisclaimer\.hidden=true/);
  assert.match(header,/},2000\)/);
  assert.match(header,/brieflyShowBeansStatus\("Saved conversation restored/);
});

test("existing NBL music remains free to listen while download entitlement is held",()=>{
  assert.match(music,/id="downloadButton"/);
  assert.match(music,/id="downloadButton"[^>]*disabled/);
  assert.match(music,/id="detailsButton"/);
  assert.match(music,/id="trackFacts"/);
  assert.match(player,/download\.disabled=true/);
  assert.match(player,/download\.removeAttribute\("href"\)/);
  assert.doesNotMatch(player,/download\.href\s*=|download\.download\s*=/);
  assert.match(player,/showDetails\(track\)/);
  assert.match(catalog,/title: "Still Walking"/);
  assert.match(catalog,/title: "You Hear It Too"/);
  assert.equal((catalog.match(/purchaseUrl: ""/g)||[]).length,2);
  assert.equal((catalog.match(/previewDurationSeconds: 45/g)||[]).length,2);
  assert.doesNotMatch(player+music,/MUREKA_API_KEY|checkout\.stripe\.com|sk_live_/);
});

test("future songs use one catalog entry and inherit the complete player flow",()=>{
  assert.ok(Array.isArray(tracks));
  assert.ok(tracks.length>0);
  assert.match(catalog,/See ADDING_SONGS\.md/);
  assert.match(player,/tracks\.forEach\(\(track, i\) =>/);
  assert.match(player,/audio\.addEventListener\("ended", \(\) => advance\(true\)\)/);
  const ids=new Set();
  for(const track of tracks){
    for(const field of ["id","title","artist","credit","songwriter","producer","label","rightsHolder","publisher","releaseDate","album","cover","audio"]){
      assert.equal(typeof track[field],"string",`${track.id||"track"}.${field} must be text`);
      assert.ok(track[field].trim(),`${track.id||"track"}.${field} must not be blank`);
    }
    assert.ok(!ids.has(track.id),`duplicate music id: ${track.id}`);
    ids.add(track.id);
    assert.equal(track.purchaseUrl,"",`${track.id} must not silently add checkout`);
    assert.equal(track.previewSeconds,0,`${track.id} legacy cap stays off because the physical file is clipped`);
    assert.equal(track.previewDurationSeconds,45,`${track.id} advertises only a 45-second preview`);
    for(const mediaPath of [track.audio,track.cover]){
      assert.doesNotMatch(mediaPath,/^https?:/i,`${track.id} media must stay NBL-hosted`);
      const decoded=decodeURIComponent(mediaPath.split("?")[0]).replace(/^\.\.\//,"");
      assert.ok(existsSync(new URL("../"+decoded,import.meta.url)),`${track.id} media is missing: ${decoded}`);
    }
  }
});

test("track credits expose real creator, artist, NBL label, ownership and not invented dates",()=>{
  for(const field of ["songwriter","producer","label","rightsHolder","publisher","releaseDate","album"])assert.ok(catalog.includes(field+":"),field);
  assert.match(catalog,/songwriter: "Jamel Hawkins"/);
  assert.match(catalog,/artist: "JMELO"/);
  assert.match(catalog,/rightsHolder: "NBL Music Productions"/);
  assert.match(catalog,/releaseDate: "Not listed"/);
  assert.match(player,/trackFacts\.append\(dt,dd\)/);
  assert.doesNotMatch(music,/upload-to-supabase|create-music-with-Mureka/);
});


test("JMELO and SHIA official label identities link to qualified artist use and rights notice",()=>{
 const legal=read("nbl-chat-legal.html");
 assert.match(music,/<strong>JMELO<\/strong> · Jamel Hawkins, human recording artist/);
 assert.match(music,/<strong>SHIA<\/strong> · NBL virtual recording artist/);
 assert.match(music,/href="\/nbl-chat-legal\.html#nbl-music-artist-rights"/);
 assert.match(legal,/id="nbl-music-artist-rights"/);
 assert.match(legal,/A virtual persona does not independently sign contracts/);
 assert.match(legal,/to the extent owned, licensed or protected by applicable law/);
 assert.match(legal,/Lawful fair use and other legal exceptions remain available/);
 assert.match(legal,/No claim of registration or exclusivity/);
});
