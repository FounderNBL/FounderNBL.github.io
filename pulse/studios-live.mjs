// Pulse Studios / LiveBeats: optional user-selected camera filters and
// RIGHTS-CONFIRMED background music through the existing Stream Video call.
// No new provider or livestream. Graceful fallback if the pinned SDK/browser
// has no registerFilter support. NEVER request camera/microphone here.
import {AUDIO_TYPES,STUDIO_LIMITS,validateLocalFile} from "./studios-core.mjs";
const $=s=>document.querySelector(s);
const VISION_VERSION="0.10.22";
const modelUrl="https://storage.googleapis.com/mediapipe-models/face_landmarker/face_landmarker/float16/1/face_landmarker.task";
function status(t){const el=$("#pulseLiveBeatsStatus");if(el)el.textContent=t;}
function watchFace(video,canvas,ctx,detector){
  let last=0,lastFace=null;
  return timestamp=>{
    if(timestamp-last>240&&video.readyState>=2){
      last=timestamp;
      try{lastFace=detector.detectForVideo(video,timestamp)?.faceLandmarks?.[0]||null;}catch{lastFace=null;}
    }
    if(!lastFace)return;
    const point=i=>lastFace[i]&&[lastFace[i].x*canvas.width,lastFace[i].y*canvas.height];
    ctx.fillStyle="rgba(255,107,151,.23)";
    for(const i of [205,425]){const p=point(i);if(!p)continue;ctx.beginPath();ctx.ellipse(p[0],p[1],canvas.width*.04,canvas.height*.035,0,0,Math.PI*2);ctx.fill();}
    const lips=[61,40,37,0,267,270,291,321,314,17,84,91];
    if(lips.every(i=>point(i))){
      ctx.beginPath();lips.forEach((i,j)=>{const p=point(i);j?ctx.lineTo(...p):ctx.moveTo(...p);});
      ctx.closePath();ctx.fillStyle="rgba(213,64,111,.3)";ctx.fill();
    }
  };
}
async function faceLandmarker(){
  const {FaceLandmarker,FilesetResolver}=await import(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VISION_VERSION}/vision_bundle.mjs`);
  const vision=await FilesetResolver.forVisionTasks(`https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@${VISION_VERSION}/wasm`);
  return FaceLandmarker.createFromOptions(vision,{baseOptions:{modelAssetPath:modelUrl,delegate:"CPU"},runningMode:"VIDEO",numFaces:1});
}
export async function setupLiveBeats(call){
  const effect=$("#pulseLiveBeatsEffect")?.value||"none";
  const file=$("#pulseLiveBeatsMusic")?.files?.[0];
  const hasMusic=Boolean(file);
  if(effect==="none"&&!hasMusic)return ()=>{};
  const cleanups=[];
  // Each optional filter must fail open: regular camera/mic still work.
  if(effect!=="none"){
    if(typeof call?.camera?.registerFilter!=="function" || typeof HTMLCanvasElement.prototype.captureStream!=="function")status("This browser/Stream SDK does not support LiveBeats camera effects. Normal Live still works.");
    else{
      let detector=null;
      if(effect==="face")try{status("Loading FaceBeats on-device…");detector=await faceLandmarker();}
      catch{status("Face tracking not available. Using Glow lighting instead.");}
      try{
        const registration=call.camera.registerFilter(input=>{
          const canvas=document.createElement("canvas"),ctx=canvas.getContext("2d");
          const video=document.createElement("video");
          video.muted=true;video.autoplay=true;video.playsInline=true;video.srcObject=input;
          let frame=0,closed=false;canvas.width=640;canvas.height=480;
          const liveFace=effect==="face"&&detector?watchFace(video,canvas,ctx,detector):null;
          const tick=t=>{
            if(closed)return;
            if(video.readyState>=2&&video.videoWidth&&video.videoHeight){
              if(canvas.width!==video.videoWidth||canvas.height!==video.videoHeight){canvas.width=video.videoWidth;canvas.height=video.videoHeight;}
              ctx.filter=effect==="noir"?"grayscale(1) contrast(1.15)":"brightness(1.06) contrast(1.05) saturate(1.08)";
              ctx.drawImage(video,0,0,canvas.width,canvas.height);ctx.filter="none";
              liveFace?.(t);
            }
            frame=requestAnimationFrame(tick);
          };
          const output=canvas.captureStream(24);
          void video.play().catch(()=>{status("Camera filter unavailable. Switch LiveBeats to None and retry.");});
          frame=requestAnimationFrame(tick);
          return {output,stop:()=>{closed=true;cancelAnimationFrame(frame);video.pause();video.srcObject=null;output.getTracks().forEach(t=>t.stop());}};
        });
        cleanups.push(()=>registration.unregister?.());
        registration.registered?.catch(()=>status("Camera effect could not be applied. Normal camera still works."));
      }catch{status("This camera effect is unsupported here. Normal Live still works.");}
      if(detector)cleanups.push(()=>detector.close?.());
    }
  }
  // Stream the user's chosen audio file; no full-song memory decode, no
  // arbitrary song duration or 40 MB editing cap. Music ends with the Live.
  let playerControl=null, musicError=null;
  if(hasMusic){
    if(!$("#pulseLiveBeatsRights")?.checked)
      musicError="Confirm you own or have permission to broadcast the selected song.";
    else if(typeof call?.microphone?.registerFilter!=="function")
      musicError="This Stream client does not support background-music mixing.";
    else{
      let ctx=null, url=null, player=null, registration=null, volume=null, syncVolume=null;
      try{
        if(file.size<1 || !(AUDIO_TYPES.has(file.type)||/\.(mp3|m4a|mp4|wav|ogg|webm)$/i.test(file.name||"")))
          throw Error("Choose a playable MP3, M4A, WAV, OGG or WebM file.");
        const AudioContextClass=window.AudioContext||window.webkitAudioContext;
        if(!AudioContextClass)throw Error("This browser cannot mix music into Live.");
        ctx=new AudioContextClass();
        url=URL.createObjectURL(file);
        player=document.createElement("audio");
        player.src=url;player.preload="auto";player.loop=true;
        const source=ctx.createMediaElementSource(player);
        const gain=ctx.createGain();
        const monitorGain=ctx.createGain();
        const monitor=$("#pulseLiveBeatsMonitor");
        // Local preview lets the host hear what was selected; headphones help
        // avoid speaker feedback into the same outgoing mic mix.
        source.connect(monitorGain);monitorGain.connect(ctx.destination);
        volume=$("#pulseLiveBeatsMusicVolume");
        syncVolume=()=>{gain.gain.value=Math.min(.8,Math.max(0,Number(volume?.value??20)/100));monitorGain.gain.value=monitor?.checked?gain.gain.value:0;};
        syncVolume();
        volume?.addEventListener("input",syncVolume);
        monitor?.addEventListener("change",syncVolume);
        source.connect(gain);
        const activeSources=new Set();
        registration=call.microphone.registerFilter(input=>{
          const dest=ctx.createMediaStreamDestination();
          const mic=ctx.createMediaStreamSource(input);
          mic.connect(dest);gain.connect(dest);
          const active={dest,mic};
          activeSources.add(active);
          return {output:dest.stream,stop:()=>{
            try{mic.disconnect();}catch{}
            try{gain.disconnect(dest);}catch{}
            for(const track of dest.stream.getTracks())track.stop();
            activeSources.delete(active);
          }};
        });
        const registered=Promise.resolve(registration.registered);
        // A filter failure must not silently send a music-free broadcast.
        registered.catch(()=>status("Music could not attach to Stream audio. Check your microphone."));
        let closed=false;
        playerControl={
          async start(){
            if(closed)throw Error("LiveBeats music is already stopped.");
            // The real Go Live tap calls play/resume before its first await.
            const play=player.play();
            const resume=ctx.resume();
            try{await Promise.all([play,resume,registered]);}
            catch{
              player.pause();
              throw Error("LiveBeats music could not play. Check the audio file and microphone.");
            }
            status("Music ON for viewers" + (monitor?.checked?" and this device":"") + ". It stops when Live ends.");
          },
          stop(){
            player.pause();
            try{player.currentTime=0;}catch{}
            status("LiveBeats music stopped.");
          },
          cleanup(){
            if(closed)return;
            closed=true;
            player.pause();
            try{registration.unregister?.();}catch{}
            for(const {dest,mic} of activeSources){
              try{mic.disconnect();}catch{}
              try{gain.disconnect(dest);}catch{}
              for(const track of dest.stream.getTracks())track.stop();
            }
            activeSources.clear();
            try{gain.disconnect();monitorGain.disconnect();source.disconnect();}catch{}
            volume?.removeEventListener("input",syncVolume);
            monitor?.removeEventListener("change",syncVolume);
            player.removeAttribute("src");player.load();
            URL.revokeObjectURL(url);
            try{void ctx.close().catch(()=>{});}catch{}
          }
        };
        cleanups.push(()=>playerControl.cleanup());
      }catch(e){
        musicError=e?.message||"Music could not be prepared.";
        status(musicError);
        try{registration?.unregister?.();}catch{}
        if(player){player.pause();player.removeAttribute("src");player.load();}
        if(url)URL.revokeObjectURL(url);
        if(volume&&syncVolume)volume.removeEventListener("input",syncVolume);
        if(ctx)try{void ctx.close().catch(()=>{});}catch{}
      }
    }
  }
  const cleanup=()=>{
    for(const task of cleanups.reverse())try{task();}catch{}
    status("LiveBeats stopped.");
  };
  cleanup.hasMusic=hasMusic;
  cleanup.startMusic=()=>{
    if(!hasMusic)return null;
    if(musicError)return Promise.reject(Error(musicError));
    if(!playerControl)return Promise.reject(Error("Selected music is unavailable."));
    return playerControl.start();
  };
  cleanup.stopMusic=()=>playerControl?.stop();
  return cleanup;
}
