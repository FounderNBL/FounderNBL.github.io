import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {aspectFor,outputSize,coverGeometry,makeWav,validateLocalFile,IMAGE_TYPES,STUDIO_LIMITS,voiceTrackWindow} from "../pulse/studios-core.mjs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const html=read("pulse/index.html"),photo=read("pulse/pulse-studios.mjs"),media=read("pulse/studios-media.mjs"),live=read("pulse/studios-live.mjs"),liveHost=read("pulse/live.mjs"),css=read("pulse/pulse-studios.css");
test("PhotoBeats framing exports real square, portrait and landscape pixel dimensions",()=>{
  assert.deepEqual(outputSize(aspectFor("square",4032,3024),512),{width:512,height:512});
  assert.deepEqual(outputSize(aspectFor("portrait",4032,3024),1080),{width:864,height:1080});
  assert.deepEqual(outputSize(aspectFor("landscape",4032,3024),1080),{width:1080,height:608});
  assert.deepEqual(outputSize(aspectFor("original",4000,3000),1080),{width:1080,height:810});
});
test("PhotoBeats safe crop geometry: rotates and constrains pan",()=>{
  const g=coverGeometry(1200,800,500,500,{rotation:0,zoom:1,panX:1000,panY:-1000});
  assert.ok(g.scale>0);assert.ok(Number.isFinite(g.shiftX));
  assert.ok(Math.abs(g.shiftX)<=((1200*g.scale-500)/2)+1);
  assert.throws(()=>coverGeometry(0,1,500,500),/Invalid image dimensions/);
  const rotated=coverGeometry(1200,800,500,500,{rotation:90,zoom:2});
  assert.ok(rotated.scale>g.scale);
});
test("Profile/photo safety limits remain below existing signed-in upload limits",()=>{
  assert.equal(STUDIO_LIMITS.profileBytes,5*1024*1024);
  assert.equal(STUDIO_LIMITS.postImageBytes,8*1024*1024);
  assert.equal(STUDIO_LIMITS.postVideoBytes,40*1024*1024);
  assert.equal(STUDIO_LIMITS.maxVideoSeconds,60);
  assert.throws(()=>validateLocalFile({type:"image/svg+xml",size:100},IMAGE_TYPES,STUDIO_LIMITS.imageBytes),/supported local file/);
  assert.throws(()=>validateLocalFile({type:"image/png",size:24*1024*1024+1},IMAGE_TYPES,STUDIO_LIMITS.imageBytes),/supported local file/);
  assert.doesNotThrow(()=>validateLocalFile({type:"image/png",size:100},IMAGE_TYPES,STUDIO_LIMITS.imageBytes));
});
test("MusicBeats PCM WAV export contains a valid header, sample count and two channels",async()=>{
  const buffer={numberOfChannels:2,length:3,sampleRate:44100,getChannelData:i=>i?[0,.5,-.5]:[0,1,-1]};
  const blob=makeWav(buffer),bytes=new DataView(await blob.arrayBuffer());
  assert.equal(blob.type,"audio/wav");assert.equal(blob.size,44+3*4);
  assert.equal(bytes.getUint32(4,true),blob.size-8);
  assert.equal(bytes.getUint16(22,true),2);
  assert.equal(bytes.getUint32(24,true),44100);
  assert.equal(bytes.getInt16(48,true),32767);
});
test("Studio user interface is in the REAL Pulse profile, composer and live; unique IDs",()=>{
  const ids=[...html.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]);
  assert.equal(ids.length,new Set(ids).size,"Duplicate DOM IDs");
  for(const id of ["psOpenProfile","psOpenPost","psOpenMenu","pulseStudiosDialog","psPhotoCanvas","psPhotoFile","psFaceDetect","psDownloadPhoto","psUsePost","psUseProfile","psVideoPlayer","psVideoStage","psMusicPlayer","psMusicExport","pulseLiveBeatsControls","pulseLiveBeatsRights"]){
    assert.ok(ids.includes(id),"missing "+id);
  }
  assert.match(html,/pulse-studios\.mjs\?v=20261129-free-profile/);
  assert.match(html,/studios-media\.mjs\?v=20261129-voice-track-v1/);
  assert.match(html,/pulse-studios\.css\?v=20261123-free-beats-v2/);
  assert.match(css,/\.ps-dialog/);
  assert.ok(html.indexOf('id="pulseLiveBeatsControls"')<html.indexOf('id="pulseLiveStart"'),"Set live effects BEFORE starting Stream");
});
test("Still stays inside camera/editing tools, never floats around the site",()=>{
  const header=read("nbl-world-header.js");
  const stillPage=read("still.html");
  const launcher=read("studio/still-launcher.js");
  assert.doesNotMatch(header,/still-launcher\.js/, "Global NBL header must not inject a floating Still launcher");
  assert.doesNotMatch(html,/still-launcher\.js/, "Pulse must not inject a floating Still launcher");
  assert.match(stillPage,/href="\/studio\/still-camera\.html"/, "Still camera must remain available on its editing page");
  assert.match(stillPage,/href="\/studio\/still-editor\.html"/, "Still editor must stay available");
  assert.match(html,/id="psOpenPost"/, "Pulse photo-editor entry remains available");
  assert.match(html,/id="psOpenMenu"/, "Pulse Studios editing entry remains available");
  assert.match(launcher,/nbl-still-camera-launcher/, "Existing portable camera code remains preserved for authorized use");
});

test("Studio never publishes, calls AI, uploads files or accesses provider secrets",()=>{
  for(const src of [photo,media,live]){
    assert.doesNotMatch(src,/\bfetch\s*\(|\.uploadImage\s*\(|\.uploadFile\s*\(|requestSubmit\s*\(|addActivity\s*\(|openai\.com\/v1|generativelanguage\.googleapis\.com|service_role/i);
  }
  assert.match(photo,/fileToInput\(\$\("#profileAvatarFile"\),file\)/);
  assert.match(photo,/fileToInput\(input,file\)/);
  assert.match(media,/new OfflineAudioContext/);
  assert.match(media,/new MediaRecorder\(output/);
  assert.match(live,/pulseLiveBeatsRights/);
});
test("FaceBeats is opt-in and free Google MediaPipe tracking works locally",()=>{
  assert.match(photo,/async function faceBeats\(/);
  assert.match(photo,/FaceLandmarker\.createFromOptions/);
  assert.match(live,/FaceLandmarker\.createFromOptions/);
  assert.match(live,/typeof call\?\.camera\?\.registerFilter/);
  assert.match(live,/typeof call\?\.microphone\?\.registerFilter/);
  assert.match(liveHost,/await \(await import\("\.\/studios-live\.mjs"\)\)\.setupLiveBeats\(state\.call\)/);
  assert.match(liveHost,/state\.liveBeatsCleanup\?\.\(\)/);
  assert.match(liveHost,/await joinWithoutCapture\(state\.call\)/);
  assert.match(liveHost,/await state\.call\.camera\.enable\(\)/);
  assert.doesNotMatch(live,/getUserMedia\s*\(/,"Camera permissions are owned by original Stream call");
});

test("LiveBeats plays selected music at Go Live for any song duration and stops on teardown",()=>{
  assert.match(live,/createMediaElementSource\(player\)/);
  assert.match(live,/URL\.createObjectURL\(file\)/);
  assert.match(live,/player\.loop=true/);
  assert.match(live,/monitorGain\.connect\(ctx\.destination\)/);
  assert.match(live,/monitor\?\.addEventListener\("change",syncVolume\)/);
  assert.match(liveHost,/Selected LiveBeats music needs the microphone/);
  assert.match(html,/id="pulseLiveBeatsMonitor" checked/);
  assert.match(live,/player\.pause\(\)/);
  assert.doesNotMatch(live,/decodeAudioData|STUDIO_LIMITS\.audioBytes/);
  assert.match(live,/cleanup\.startMusic=/);
  assert.match(live,/cleanup\.stopMusic=/);
  assert.match(liveHost,/state\.liveBeatsCleanup\?\.startMusic\?\.\(\)/);
  assert.match(liveHost,/state\.liveBeatsCleanup\?\.stopMusic\?\.\(\)/);
  assert.match(liveHost,/state\.liveBeatsCleanup\?\.\(\)/);
  assert.match(html,/20261205-exact-blue-v1/);
});

test("Profile editing remains free and optional Still creation uses its existing route",()=>{
  assert.match(html,/id="psOpenProfile"[^>]*>Edit picture · Free/);
  assert.match(html,/href="\/still\.html#image-production-title"/);
  assert.match(html,/No plan, Beanies or AI credits required for basic editing/);
  assert.match(read("studio/still-library-ui.mjs"),/still_target=profile&still_media=/);
  assert.match(read("pulse/still-intake.mjs"),/openPulseStudios\(profileRequested\?"profile":"download",kind\)/);
  assert.match(photo,/modal\.close\(\);\s*\$\("#saveProfileAvatar"\)\?\.focus\(\)/);
});

test("VoiceBeats uses local one-shot dialogue with trim-relative timing and explicit rights",()=>{assert.deepEqual(voiceTrackWindow(8,2,12),{offset:2,duration:6});assert.deepEqual(voiceTrackWindow(8,0,3),{offset:0,duration:3});for(const a of [[8,8,1],[8,-1,1],[61,0,2],[8,0,0]])assert.throws(()=>voiceTrackWindow(...a));assert.match(media,/voiceSource\.loop=false/);assert.match(media,/voiceSource\.start\(audioContext\.currentTime\+voiceWindow\.offset,0,voiceWindow\.duration\)/);assert.match(media,/psVideoVoiceRights/);assert.match(media,/psVideoOriginalVolume/);for(const id of ["psVideoVoiceFile","psVideoVoiceStart","psVideoVoiceVolume","psVideoVoiceRights","psVideoOriginalVolume"])assert.ok(html.includes('id="'+id+'"'));});
