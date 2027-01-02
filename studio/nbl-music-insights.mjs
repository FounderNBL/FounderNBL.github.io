// Optional Music Insights reuses NBL's existing GA4 property; no account, filenames, private songs, or advertising identifiers as custom fields.
const MEASUREMENT_ID="G-WD6BG3KRP5";
const CONSENT_KEY="nbl-music-insights-consent-v1";
const DENIED=Object.freeze({analytics_storage:"denied",ad_storage:"denied",ad_user_data:"denied",ad_personalization:"denied"});
const EVENT_TYPES=new Set(["nbl_music_preview_started","nbl_music_preview_30s","nbl_music_preview_completed"]);
export function createListenMeter(report){
 let id=null,previous=null,seconds=0,started=false,qualified=false,completed=false,finished=false;
 const emit=name=>{if(id&&EVENT_TYPES.has(name))report(name,id);};
 return {
  reset(trackId){id=trackId;previous=null;seconds=0;started=false;qualified=false;completed=false;finished=false;},
  interrupt(){previous=null;},
  sample(mediaTime,wallMs,playing=true){
   if(!playing||finished||!Number.isFinite(mediaTime)||!Number.isFinite(wallMs)){previous=null;return;}
   if(previous){const delta=mediaTime-previous.media,wall=(wallMs-previous.wall)/1000;
    // Ignore jumps (including forward/backward seek) and long suspended callbacks.
    if(delta>0&&wall>0&&wall<=5&&delta<=wall*1.75+0.20){seconds+=Math.min(delta,wall+0.10);
      if(!started&&seconds>=1){started=true;emit("nbl_music_preview_started");}
      if(!qualified&&seconds>=30){qualified=true;emit("nbl_music_preview_30s");}
    }
   }previous={media:mediaTime,wall:wallMs};
  },
  end(duration){if(!completed&&started&&Number.isFinite(duration)&&duration>0&&seconds>=duration*.9){completed=true;emit("nbl_music_preview_completed");}finished=true;previous=null;},
  state(){return {id,seconds,started,qualified,completed,finished};}
 };
}
export function mountMusicInsights({audio,catalogIds,doc=document,win=window,now=()=>performance.now()}){
 const on=doc.getElementById("musicInsightsEnable"),off=doc.getElementById("musicInsightsDisable"),status=doc.getElementById("musicInsightsStatus");
 const valid=new Set(catalogIds.filter(id=>typeof id==="string"&&/^[a-z0-9-]{3,72}$/.test(id)));
 const noop={reset(){},replayIfEnded(){}};
 if(!on||!off||!status||!audio)return noop;
 let enabled=false,ready=false,startedTag=false,selected=null;
 function consented(){try{return win.localStorage.getItem(CONSENT_KEY)==="yes";}catch{return false;}}
 function saveConsent(value){try{if(value)win.localStorage.setItem(CONSENT_KEY,"yes");else win.localStorage.removeItem(CONSENT_KEY);return true;}catch{return false;}}
 function gtag(...args){win.dataLayer=win.dataLayer||[];win.dataLayer.push(args);}
 function render(message){on.hidden=enabled;off.hidden=!enabled;status.textContent=message||(enabled?"Optional listening statistics enabled.":"Listening statistics off. Music works normally.");}
 const meter=createListenMeter((event,id)=>{if(enabled&&ready&&consented()&&valid.has(id)&&EVENT_TYPES.has(event))gtag("event",event,{nbl_surface:"music_web",nbl_track_id:id});});
 function enable(){
  if(!saveConsent(true)){render("Cannot save consent. Statistics remain off.");return;}
  enabled=true;win["ga-disable-"+MEASUREMENT_ID]=false;
  meter.reset(selected);
  if(!startedTag){startedTag=true;gtag("consent","default",DENIED);gtag("consent","update",{analytics_storage:"granted"});gtag("js",new Date());
   gtag("config",MEASUREMENT_ID,{send_page_view:false,allow_google_signals:false,allow_ad_personalization_signals:false,page_location:"https://newbeansland.org/studio/",page_title:"NBL Music"});
   const script=doc.createElement("script");script.async=true;script.src="https://www.googletagmanager.com/gtag/js?id="+encodeURIComponent(MEASUREMENT_ID);
   script.onload=()=>{ready=true;if(!enabled)gtag("consent","update",DENIED);else render();};
   script.onerror=()=>{ready=false;startedTag=false;enabled=false;saveConsent(false);win["ga-disable-"+MEASUREMENT_ID]=true;render("Listening statistics unavailable; playback is unaffected.");};doc.head.appendChild(script);
  }else gtag("consent","update",{analytics_storage:"granted"});
  render();
 }
 function disable(){enabled=false;saveConsent(false);meter.reset(null);win["ga-disable-"+MEASUREMENT_ID]=true;if(startedTag)gtag("consent","update",DENIED);render();}
 on.addEventListener("click",enable);off.addEventListener("click",disable);win["ga-disable-"+MEASUREMENT_ID]=!consented();
 audio.addEventListener("timeupdate",()=>{if(enabled&&ready&&consented())meter.sample(audio.currentTime,now(),!audio.paused&&!audio.seeking&&audio.readyState>=2);});
 for(const event of ["pause","waiting","seeking","stalled"])audio.addEventListener(event,()=>meter.interrupt());
 audio.addEventListener("ended",()=>{if(enabled&&ready&&consented())meter.end(audio.duration);});
 render();if(consented())enable();
 return {reset(id){selected=valid.has(id)?id:null;meter.reset(selected);},replayIfEnded(){if(meter.state().finished)meter.reset(selected);}};
}
