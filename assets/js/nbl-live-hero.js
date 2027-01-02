// Optional motion, never autoplay or preload. The original cover always stays in layout.
(()=> {
  const frame=document.getElementById("nblHeroFrame");
  const button=document.getElementById("nblHeroPlay");
  if(!frame||!button)return;
  const video=frame.querySelector("[data-nbl-hero-video]");
  const hint=button.querySelector(".nbl-hero-hint");
  if(!video||!hint)return;
  let active=false, generation=0, state="idle";
  const labels={
    en:{idle:["Play New Beansland hero video","▶ Touch to bring it to life"],loading:["Stop loading hero video","Loading… · Tap to stop"],playing:["Stop New Beansland hero video","■ Tap to stop"],error:["Retry New Beansland hero video","▶ Tap to retry"]},
    es:{idle:["Reproducir video de New Beansland","▶ Toca para darle vida"],loading:["Detener carga del video","Cargando… · Toca para detener"],playing:["Detener video de New Beansland","■ Toca para detener"],error:["Reintentar video de New Beansland","▶ Toca para reintentar"]}
  };
  function render(){const pair=(document.documentElement.lang==="es"?labels.es:labels.en)[state];button.setAttribute("aria-label",pair[0]);button.setAttribute("aria-pressed",String(active));hint.textContent=pair[1];}
  function stop(next="idle"){
    ++generation;active=false;video.pause();video.hidden=true;video.removeAttribute("src");video.load();state=next;render();
  }
  button.addEventListener("click",()=>{
    if(active){stop();return;}
    active=true;const ticket=++generation;state="loading";render();
    video.src=button.dataset.video;
    // Play from the explicit gesture, retaining the original soundtrack.
    video.play().then(()=>{
      if(!active||ticket!==generation)return;
      video.hidden=false;state="playing";render();
    }).catch(()=>{if(active&&ticket===generation)stop("error");});
  });
  video.addEventListener("ended",()=>{if(active)stop();});
  video.addEventListener("error",()=>{if(active)stop("error");});
  document.addEventListener("keydown",event=>{if(active&&event.key==="Escape")stop();});
  document.addEventListener("click",event=>{if(active&&!frame.contains(event.target))stop();});
  document.addEventListener("visibilitychange",()=>{if(active&&document.hidden)stop();});
  document.addEventListener("nbl:languagechange",render);
  window.addEventListener("pagehide",()=>{if(active)stop();});
  button.hidden=false;render();
})();
