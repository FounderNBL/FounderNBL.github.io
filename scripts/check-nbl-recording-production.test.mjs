import test from 'node:test';
import assert from 'node:assert/strict';
import {nearestCorrection,analyseVocal,masterGain} from '../studio/recording-production.mjs';
test('tune is key-aware and amount-aware',()=>{
 assert(Math.abs(nearestCorrection(430,0,'chromatic',1)-12*Math.log2(440/430))<1e-8);
 assert(Math.abs(nearestCorrection(430,0,'chromatic',.5)-6*Math.log2(440/430))<1e-8);
 assert.equal(nearestCorrection(440,0,'chromatic',0),0);
 assert.equal(nearestCorrection(0,0,'chromatic',1),0);
 assert(Math.abs(nearestCorrection(277.18,0,'major',1))>.9);
});
test('reject silent and stereo vocal input',()=>{
 const sr=44100, data=new Float32Array(sr), b={length:data.length,numberOfChannels:1,sampleRate:sr,duration:1,getChannelData(){return data}};
 assert.throws(()=>analyseVocal(b),/No reliable sustained/);
 assert.throws(()=>analyseVocal({...b,numberOfChannels:2}),/mono/);
});
test('master preserves ceiling and gain limit, reports actual RMS and rejects silence',()=>{
 const a=new Float32Array([1,-2,0]),b=new Float32Array([.2,.1,-.2]),p=masterGain([a,b]);assert(p.peakDb<=-1+1e-8);
 const quiet=masterGain([Float32Array.of(.001),Float32Array.of(.001)]);assert(quiet.gain<=10**(.6));
 assert.throws(()=>masterGain([a,Float32Array.of(1)]),/Stereo/);
 assert.throws(()=>masterGain([Float32Array.of(0),Float32Array.of(0)]),/silent/);
});
