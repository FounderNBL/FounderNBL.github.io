// No video URL is assigned until a visitor explicitly activates a cover.
(()=> {
  const buttons=Array.from(document.querySelectorAll("[data-nbl-live-cover]"));
  if(!buttons.length)return;
  let active=null, generation=0;
  const labelsEs={"▶ Touch to animate":"▶ Toca para animar","Loading… · Tap to stop":"Cargando… · Toca para detener","■ Tap to stop":"■ Toca para detener","▶ Tap to retry":"▶ Toca para reintentar"};
  const lastStatus=new WeakMap();
  const status=(button,playing,label)=>{
    lastStatus.set(button,[playing,label]);
    const es=document.documentElement.lang==="es";
    button.setAttribute("aria-pressed",String(playing));
    button.setAttribute("aria-label",es?((playing?"Detener la animación de la portada de ":"Animar la portada de ")+button.dataset.title):((playing?"Stop animation of ":"Animate ")+button.dataset.title+" cover"));
    button.querySelector(".nbl-cover-hint").textContent=es?(labelsEs[label]||label):label;
  };
  const refreshLanguage=()=>{for(const button of buttons)status(button,...(lastStatus.get(button)||[false,"▶ Touch to animate"]));};
  document.addEventListener("nbl:languagechange",refreshLanguage);
  refreshLanguage();
  function stop(button=active){
    if(!button)return;
    if(button===active){active=null;generation++;}
    const video=button.querySelector("video"),image=button.querySelector("img");
    video.pause();video.removeAttribute("src");video.load();
    video.hidden=true;image.hidden=false;status(button,false,"▶ Touch to animate");
  }
  for(const button of buttons){
    const video=button.querySelector("video"),image=button.querySelector("img");
    button.addEventListener("click",()=>{
      if(active===button){stop();return;}
      stop();active=button;const request=++generation;
      status(button,true,"Loading… · Tap to stop");
      video.muted=true;video.src=button.dataset.video;
      // Remain on the original still until the browser actually plays video.
      video.play().then(()=>{
        if(active!==button||request!==generation)return;
        video.hidden=false;image.hidden=true;status(button,true,"■ Tap to stop");
      }).catch(()=>{
        if(active!==button||request!==generation)return;
        stop(button);status(button,false,"▶ Tap to retry");
      });
    });
    video.addEventListener("error",()=>{if(active===button){stop(button);status(button,false,"▶ Tap to retry");}});
  }
  document.addEventListener("click",event=>{if(active&&!active.contains(event.target))stop();});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)stop();});
  window.addEventListener("pagehide",()=>stop());
  document.addEventListener("keydown",event=>{if(event.key==="Escape")stop();});
})();
