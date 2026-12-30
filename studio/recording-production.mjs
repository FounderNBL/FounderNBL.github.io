import {bounded,detectPitch,validAudioBuffer} from './recording-engine.mjs';
const scales={chromatic:[0,1,2,3,4,5,6,7,8,9,10,11],major:[0,2,4,5,7,9,11],minor:[0,2,3,5,7,8,10]};
const db=x=>x>0?20*Math.log10(x):-Infinity;
export function nearestCorrection(hz,root,scale,strength){
 if(!Number.isFinite(hz)||hz<60||hz>1200||!scales[scale]||!Number.isInteger(root)||root<0||root>11)return 0;
 const n=69+12*Math.log2(hz/440);let best=Math.round(n),distance=Infinity;
 for(let k=Math.floor(n)-2;k<=Math.ceil(n)+2;k++){if(!scales[scale].includes(((k-root)%12+12)%12))continue;const d=Math.abs(k-n);if(d<distance){best=k;distance=d;}}
 return bounded((best-n)*bounded(strength,0,1),-2,2);
}
export function analyseVocal(buffer,{root=0,scale='chromatic',strength=.8}={}){
 if(!validAudioBuffer(buffer)||buffer.duration>90)throw Error('Choose an isolated vocal track up to 90 seconds.');
 if(buffer.numberOfChannels!==1)throw Error('Pitch correction is for isolated mono vocals. Import or record a mono vocal take.');
 const rate=buffer.sampleRate,raw=buffer.getChannelData(0),factor=Math.max(1,Math.round(rate/12000)),sr=rate/factor,size=Math.round(sr*.085),hop=Math.round(rate*.1),positions=[];
 let voiced=0;
 for(let center=0;center<raw.length;center+=hop){
  const x=new Float32Array(size);let start=center-Math.floor(size*factor/2);
  for(let i=0;i<size;i++){let sum=0;for(let j=0;j<factor;j++)sum+=raw[start+i*factor+j]??0;x[i]=sum/factor}
  const p=detectPitch(x,sr),good=p&&p.confidence>.86;
  if(good)voiced++;
  positions.push({input:center/rate,semitones:good?nearestCorrection(p.hz,root,scale,strength):0,voiced:!!good});
 }
 if(voiced<2)throw Error('No reliable sustained vocal pitch found. Keep the original take and try a cleaner isolated vocal.');
 return {positions,voiced};
}
const timeout=(promise,ms)=>{let id;return Promise.race([promise,new Promise((_,r)=>{id=setTimeout(()=>r(Error('Pitch engine did not respond. Original recording unchanged.')),ms)})]).finally(()=>clearTimeout(id));};
export async function tuneVocal(buffer,options,Offline=globalThis.OfflineAudioContext){
 if(!Offline)throw Error('Pitch processing is not available on this browser.');
 const {positions,voiced}=analyseVocal(buffer,options),sr=buffer.sampleRate,pad=Math.ceil(sr*.3),offline=new Offline(1,buffer.length+pad*2,sr);
 const {default:Stretch}=await import('./vendor/signalsmith-stretch-1.3.2.mjs');
 let node;try{
  node=await timeout(Stretch(offline,{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[1]}),10000);
  node.connect(offline.destination);
  const original=new Float32Array(buffer.getChannelData(0));await timeout(node.addBuffers([original]),10000);
  const segments=positions.map(p=>({input:p.input,output:pad/sr+p.input,semitones:p.semitones}));
  if(await timeout(node.scheduleOfflinePitch(segments),10000)!==true)throw Error('Pitch schedule was rejected.');
  const rendered=await timeout(offline.startRendering(),90000),a=rendered.getChannelData(0),out=offline.createBuffer(1,buffer.length,sr),target=out.getChannelData(0);
  // Preserve unvoiced consonants and taper in/out of reliable pitch regions.
  let max=0,energy=0;
  for(let i=0;i<target.length;i++){const frame=i/sr/.1,k=Math.floor(frame),f=frame-k,one=positions[Math.min(k,positions.length-1)],two=positions[Math.min(k+1,positions.length-1)];const wet=(one.voiced?1:0)*(1-f)+(two.voiced?1:0)*f;const y=a[i+pad]*wet+original[i]*(1-wet);if(!Number.isFinite(y))throw Error('Invalid pitch render. Original unchanged.');target[i]=y;max=Math.max(max,Math.abs(y));energy+=y*y;}
  if(energy/target.length<1e-8||max>4)throw Error('Pitch render is unusable. Original unchanged.');
  return {buffer:out,voiced,total:positions.length};
 }finally{try{node?.disconnect()}catch{}}
}
export function masterGain(channels,profile='balanced'){
 if(!Array.isArray(channels)||channels.length!==2||channels[0].length!==channels[1].length||!channels[0].length)throw Error('Stereo mix required.');
 const rmsTarget={gentle:-18,balanced:-15,punchy:-12}[profile];if(rmsTarget===undefined)throw Error('Unknown mastering profile.');
 let peak=0,square=0,count=0;
 for(const c of channels)for(const s of c){if(!Number.isFinite(s))throw Error('Invalid audio sample.');peak=Math.max(peak,Math.abs(s));square+=s*s;count++}
 if(peak<1e-7)throw Error('The mix is silent.');
 const rms=Math.sqrt(square/count),ceiling=10**(-1/20),gain=Math.min(10**(12/20),10**(rmsTarget/20)/rms,ceiling/peak);
 return {gain,peakDb:db(peak*gain),rmsDb:db(rms*gain)};
}
