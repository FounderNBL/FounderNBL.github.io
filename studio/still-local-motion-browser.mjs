// Browser adapter for the canonical Foundation text-only motion plan.
// No network, provider, credentials, scripts, external assets or audio.
import {describeLocalMotionPlan} from "./still-local-motion-plan.mjs";
const palette={
 nbl:["#071a31","#1e76ba","#e4b45b","#f4f8ff","#98b3cf"],
 community:["#0c2432","#3ca58a","#f0c35a","#fbf8ef","#bdd7cb"],
 kidz:["#35204d","#cf6f94","#f4c757","#fff8e7","#ded0ea"],
 grey:["#20252f","#7b9aae","#edc16c","#f6f7fa","#c8d3dc"]
};
const ease=t=>1-(1-Math.min(1,Math.max(0,t)))**3;
function round(ctx,x,y,w,h,r,fill,stroke){
 if(w<=0||h<=0)return;
 ctx.beginPath();ctx.roundRect(x,y,w,h,Math.min(r,w/2,h/2));if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.stroke()}
}
function path(ctx,pts,color,width=1,fill=false){ctx.beginPath();pts.forEach(([x,y],i)=>i?ctx.lineTo(x,y):ctx.moveTo(x,y));if(fill){ctx.closePath();ctx.fillStyle=color;ctx.fill()}else{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.stroke()}}
function dot(ctx,x,y,r,fill,stroke,width=1){if(r<=0)return;ctx.beginPath();ctx.arc(x,y,r,0,Math.PI*2);if(fill){ctx.fillStyle=fill;ctx.fill()}if(stroke){ctx.strokeStyle=stroke;ctx.lineWidth=width;ctx.stroke()}}
function text(ctx,value,x,y,maxWidth,maxHeight,start,color,bold){
 if(!value)return;
 for(let size=Math.floor(start);size>=12;size--){
  ctx.font=(bold?"700 ":"400 ")+size+"px system-ui,sans-serif";
  const lines=[];let line="",fit=true;
  for(let word of value.split(" ")){if(ctx.measureText(word).width>maxWidth){fit=false;break}let candidate=line?line+" "+word:word;if(ctx.measureText(candidate).width>maxWidth){lines.push(line);line=word}else line=candidate}
  if(line)lines.push(line);if(!fit||lines.length*size*1.25>maxHeight)continue;
  ctx.textAlign="center";ctx.textBaseline="top";ctx.fillStyle=color;lines.forEach((v,i)=>ctx.fillText(v,x,y+i*size*1.25));return;
 }
 throw Error("Text does not fit. Shorten the title or caption.");
}
export function motionSceneAt(plan,seconds){
 let t=Math.max(0,seconds);
 for(const scene of plan.scenes){if(t<scene.seconds)return {scene,t};t-=scene.seconds}
 const scene=plan.scenes.at(-1);return {scene,t:scene.seconds};
}
export function drawMotionFrame(canvas,description,seconds){
 const {plan,width:w,height:h}=description;const {scene:s,t}=motionSceneAt(plan,seconds);
 if(canvas.width!==w)canvas.width=w;if(canvas.height!==h)canvas.height=h;
 const c=canvas.getContext("2d");if(!c)throw Error("Canvas rendering is not available.");
 const [bg,accent,gold,fg,muted]=palette[plan.palette],u=Math.min(w,h)/540,m=34*u,x=w/2,cy=h*.54,e=Math.min(w*.66,h*.40),phase=ease(t);
 c.fillStyle=bg;c.fillRect(0,0,w,h);c.lineWidth=1;
 const grid=plan.palette==="nbl"||plan.palette==="community"?"#243647":"#45364f";
 for(let i=0;i<w;i+=54*u)path(c,[[i,0],[i,h]],grid);
 for(let i=0;i<h;i+=54*u)path(c,[[0,i],[w,i]],grid);
 round(c,m,m,w-2*m,h-2*m,24*u,bg,muted);
 round(c,m+10*u,h-m-8*u,(w-2*m-20*u)*Math.min(1,t/s.seconds),4*u,2,gold);
 text(c,s.title,x,h*.12,w-2*m-30*u,h*.22,44*u,fg,true);
 if(s.kind==="neighborhood"){
  const g=cy+e*.27,spacing=e/3;path(c,[[x-e*.6,g],[x+e*.6,g]],muted,2*u);
  for(let i=0;i<3;i++){const q=ease((t-i*.22)/.85),a=x+(i-1)*spacing,bw=spacing*.7,bh=e*.38,y=g-bh*q;
   round(c,a-bw/2,y,bw,bh*q,5, i===1?gold:accent);path(c,[[a-bw*.65,y],[a,y-bh*.4*q],[a+bw*.65,y]],i===1?fg:gold,1,true);
   if(q>.94){c.fillStyle=bg;c.fillRect(a-bw*.23,y+bh*.3,bw*.19,bh*.2);c.fillRect(a+bw*.11,y+bh*.3,bw*.18,bh*.2);c.fillRect(a-bw*.08,g-bh*.3,bw*.16,bh*.3)}
  }
 }else if(s.kind==="lesson"){
  for(let i=0;i<3;i++)dot(c,x+(i-1)*e*.38,cy,e*.12*ease((t-i*.18)/.8),i===2?gold:accent);path(c,[[x-e*.55,cy+e*.21],[x+e*.55,cy+e*.21]],muted,2);
 }else if(s.kind==="storybook"){
  for(const d of [-1,1]){const a=x+d*e*.36*phase;path(c,[[x,cy+e*.19],[a,cy+e*.12],[a,cy-e*.24],[x,cy-e*.14]],d<0?fg:gold,1,true);if(phase>.25)for(let i=0;i<3;i++)path(c,[[x+d*e*.05,cy-e*.07+i*e*.06],[a-d*e*.04,cy-e*.13+i*e*.06]],bg,2)}
 }else if(s.kind==="steps"){
  for(let i=0;i<3;i++){const q=ease((t-i*.3)/.65),a=x+(i-1)*e*.38,r=e*.12*q;round(c,a-r,cy-r,2*r,2*r,8,i===2?gold:accent);if(q>.75)path(c,[[a-r*.48,cy],[a-r*.1,cy+r*.35],[a+r*.52,cy-r*.42]],bg,4*u)}
 }else{
  for(let i=0;i<3;i++)dot(c,x,cy,e*(.12+i*.07)*ease((t-i*.15)/.7),null,i===0?gold:accent,3*u);let r=e*.07*phase;round(c,x-r,cy-r,r*2,r*2,5,gold)
 }
 text(c,s.caption,x,h*.77,w-2*m-36*u,h*.14,23*u,muted,false);
}
export function chooseMotionMime(recorder=globalThis.MediaRecorder){
 if(typeof recorder?.isTypeSupported!=="function")return "";
 return ["video/webm;codecs=vp8","video/webm;codecs=vp9","video/webm","video/mp4"].find(t=>recorder.isTypeSupported(t))||"";
}
export function motionBrowserSupported(canvas){return typeof canvas?.captureStream==="function"&&!!chooseMotionMime()}
export async function recordLocalMotion(canvas,input,{signal,onProgress=()=>{},isCurrent=()=>true}={}){
 const d=describeLocalMotionPlan(input),mime=chooseMotionMime();if(!mime||!motionBrowserSupported(canvas))throw Error("Your browser cannot export video here.");
 if(signal?.aborted||!isCurrent()||document.hidden)throw Error("Open the Still editor before recording.");
 // Validate text fit for every scene before any recorder is started.
 let startAt=0;for(let s of d.plan.scenes){drawMotionFrame(canvas,d,startAt+s.seconds/2);startAt+=s.seconds}drawMotionFrame(canvas,d,0);
 const stream=canvas.captureStream(d.fps);let recorder;
 try{recorder=new MediaRecorder(stream,{mimeType:mime,videoBitsPerSecond:2000000})}catch(e){stream.getTracks().forEach(t=>t.stop());throw e}
 return new Promise((resolve,reject)=>{
  const chunks=[];let bytes=0,failed=false,done=false,raf,timer,start;
  const cleanup=()=>{cancelAnimationFrame(raf);clearTimeout(timer);signal?.removeEventListener("abort",abort);document.removeEventListener("visibilitychange",visibility);stream.getTracks().forEach(t=>t.stop())};
  const fail=msg=>{if(done)return;done=true;failed=true;cleanup();try{if(recorder.state!=="inactive")recorder.stop()}catch{}reject(Error(msg))};
  const abort=()=>fail("Recording canceled. No file was saved.");
  const visibility=()=>{if(document.hidden)abort()};
  signal?.addEventListener("abort",abort,{once:true});document.addEventListener("visibilitychange",visibility);
  recorder.ondataavailable=e=>{if(done||failed||!e.data?.size)return;bytes+=e.data.size;if(bytes>25*1024*1024){fail("Video exceeds the local size limit.");return}chunks.push(e.data)};
  recorder.onerror=()=>fail("The browser could not encode this video.");
  recorder.onstop=()=>{if(done||failed)return;if(!isCurrent()||signal?.aborted||!bytes){fail("Recording was interrupted.");return}done=true;cleanup();const type=(recorder.mimeType||mime).split(";")[0];resolve(new Blob(chunks,{type}))};
  const tick=now=>{if(done||failed)return;if(!isCurrent()||signal?.aborted||document.hidden){abort();return}let t=(now-start)/1000;
   try{drawMotionFrame(canvas,d,Math.min(t,d.seconds));onProgress(Math.min(1,t/d.seconds))}catch(e){fail(e.message);return}
   if(t>=d.seconds){try{recorder.stop()}catch{fail("Video could not be finished.")};return}
   raf=requestAnimationFrame(tick);
  };
  try{recorder.start(250);start=performance.now();raf=requestAnimationFrame(tick);timer=setTimeout(()=>fail("Recording timed out. Keep this tab visible."),(d.seconds+5)*1000)}catch{fail("Video could not start.")}
 });
}
