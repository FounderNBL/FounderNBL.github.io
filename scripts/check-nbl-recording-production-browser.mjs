import {createRequire} from 'node:module';const {chromium}=createRequire(import.meta.url)('playwright');
import assert from 'node:assert/strict';import {spawn} from 'node:child_process';import fs from 'node:fs';import os from 'node:os';import path from 'node:path';import{wavBytes,detectPitch}from '../studio/recording-engine.mjs';
const root=path.dirname(path.dirname(new URL(import.meta.url).pathname)),dir=fs.mkdtempSync(path.join(os.tmpdir(),'nbl-prod-')),sr=44100;let phase=0;
const v=Float32Array.from({length:sr*4},(_,i)=>{const f=i<sr*2?430:510;phase+=2*Math.PI*f/sr;return .14*Math.sin(phase)*Math.min(1,i/200,(sr*4-i)/200)});
fs.writeFileSync(dir+'/vocal.wav',Buffer.from(wavBytes([v],sr).bytes));
const base='http://127.0.0.1:18767', server=spawn('python',['-m','http.server','18767','--bind','127.0.0.1'],{cwd:root,stdio:'ignore'});let browser;
try{
for(let i=0;i<30;i++){try{if((await fetch(base+'/studio/recording.html')).ok)break}catch{}await new Promise(r=>setTimeout(r,100))}
browser=await chromium.launch({executablePath:process.env.CHROME_BIN||'/tmp/chromium',args:['--no-sandbox','--disable-dev-shm-usage','--autoplay-policy=no-user-gesture-required']});
const context=await browser.newContext({viewport:{width:1440,height:900},acceptDownloads:true});const p=await context.newPage(),errors=[],external=[];p.on('pageerror',e=>errors.push(e.message));p.on('request',r=>{if(!r.url().startsWith(base)&&!r.url().startsWith('blob:'))external.push(r.url())});await p.goto(base+'/studio/recording.html');
await p.locator('#audioFile').setInputFiles(dir+'/vocal.wav');await p.waitForFunction(()=>document.querySelectorAll('#trackList .track').length===1);await p.locator('#vocalTrack').selectOption({label:'vocal.wav'});await p.locator('#tuneStrength').selectOption('1');await p.locator('#applyTune').click();
await p.waitForFunction(()=>document.querySelectorAll('#trackList .track').length===2||!document.getElementById('applyTune').disabled,{timeout:110000});if(await p.locator('#trackList .track').count()!==2)throw Error(await p.locator('#status').textContent());
assert.equal(await p.locator('#trackList .track').nth(0).getByRole('button',{name:'Mute'}).getAttribute('aria-pressed'),'true');
let dlP=p.waitForEvent('download');await p.locator('#trackList .track').nth(1).getByRole('button',{name:'Stem'}).click();let dl=await dlP;await dl.saveAs(dir+'/tuned.wav');const buf=fs.readFileSync(dir+'/tuned.wav');assert.equal(buf.length,44+sr*4*4);
const decode=offset=>Float32Array.from({length:4096},(_,i)=>buf.readInt16LE(44+(offset+i)*4)/32768);
const pitch1=detectPitch(decode(sr),sr),pitch2=detectPitch(decode(sr*3),sr);console.log('Tuned copy pitches',pitch1,pitch2);
assert(Math.abs(pitch1.hz-440)<5);assert(Math.abs(pitch2.hz-523.25)<6);
dlP=p.waitForEvent('download');await p.locator('#exportMaster').click();dl=await dlP;await dl.saveAs(dir+'/master.wav');const m=fs.readFileSync(dir+'/master.wav');let peak=0;for(let i=44;i<m.length;i+=2)peak=Math.max(peak,Math.abs(m.readInt16LE(i))/32768);assert(peak>.01&&peak<=Math.pow(10,-1/20)+.001);assert(m.length===buf.length);console.log('Actual mastered WAV:',peak,await p.locator('#masterStatus').textContent());
await p.locator('#projectName').fill('Song A');await p.locator('#save').click();await p.waitForFunction(()=>document.getElementById('status').textContent.includes('saved on this browser'));await p.locator('#projectName').fill('Song B');p.once('dialog',d=>d.dismiss());await p.locator('#save').click();await p.waitForFunction(()=>document.getElementById('status').textContent.includes('Save cancelled'));await p.reload();await p.locator('#restore').click();await p.waitForFunction(()=>document.querySelectorAll('#trackList .track').length===2);assert.equal(await p.locator('#projectName').inputValue(),'Song A');console.log('Slot overwrite cancelled; original editable Song A restored.');
// Actual two tabs sharing one browser storage slot: the original page displays Song A.
const other=await context.newPage();await other.goto(base+'/studio/recording.html');
await other.waitForFunction(()=>document.getElementById('savedSlot').textContent.includes('Song A'));
await other.locator('#restore').click();await other.waitForFunction(()=>document.querySelectorAll('#trackList .track').length===2);
await other.locator('#projectName').fill('Song C');other.once('dialog',d=>d.accept());await other.locator('#save').click();
await other.waitForFunction(()=>document.getElementById('status').textContent.includes('saved on this browser'));
await p.locator('#clearSaved').click();await p.waitForFunction(()=>document.getElementById('status').textContent.includes('Saved slot changed'));
assert((await p.locator('#savedSlot').textContent()).includes('Song C'));
await other.reload();await other.locator('#restore').click();await other.waitForFunction(()=>document.querySelectorAll('#trackList .track').length===2);
assert.equal(await other.locator('#projectName').inputValue(),'Song C');
p.once('dialog',d=>{assert(d.message().includes('Song C'));return d.accept()});await p.locator('#clearSaved').click();await p.waitForFunction(()=>document.getElementById('status').textContent.includes('saved project deleted'));
assert.equal(await p.locator('#trackList .track').count(),2);assert((await p.locator('#savedSlot').textContent()).includes('empty'));await other.close();
console.log('Real two-tab stale delete rejected; confirmed exact replacement deleted; current open audio preserved.');
await p.screenshot({path:dir+'/production-ui.png',fullPage:true});assert.deepEqual(errors,[]);assert.deepEqual(external,[]);console.log(dir);
}finally{await browser?.close();server.kill()}
