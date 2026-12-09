import {createNblWebPerformance,loadNblFirebasePerformance} from "./nbl-firebase-performance.mjs";
 // Existing public web app registration on newbeansland.org, deliberately shared for the
 // homepage pilot. No Analytics/Messaging SDK, no identity or custom user attributes.
 const config=Object.freeze({"apiKey":"AIzaSyAX67NUg_cEMQwAjpftE5G8upaNn_M1QvI","projectId":"project-e2272e79-b25e-4100-908","appId":"1:956070126246:web:d817e7fdd36d72f1980a67"});
 const key="nbl-home-performance-opt-in-v1";
 const button=document.querySelector("[data-nbl-home-perf]");
 const status=document.querySelector("[data-nbl-home-perf-status]");
 const publicHome=()=>location.origin==="https://newbeansland.org"&&["/","/index.html"].includes(location.pathname)&&!location.search&&!location.hash;
 function choice(){try{return localStorage.getItem(key)==="yes"}catch{return false}}
 function save(on){try{if(on)localStorage.setItem(key,"yes");else localStorage.removeItem(key);return true}catch{return false}}
 const perf=createNblWebPerformance({config,allowedAppId:config.appId,consent:()=>publicHome()&&choice(),load:loadNblFirebasePerformance});
 let epoch=0,recorded=false;
 function render(text){if(button){button.textContent=choice()?"Turn off performance diagnostics":"Turn on performance diagnostics";button.setAttribute("aria-pressed",String(choice()));}if(status)status.textContent=text||""}
 async function activate(){
  const ticket=++epoch;
  if(!publicHome()||!choice()){perf.disable();return}
  render("Connecting…");
  const enabled=await perf.enable();
  if(ticket!==epoch||!choice()||!publicHome()){perf.disable();return}
  if(!enabled){save(false);render("Diagnostics unavailable.");return}
  render("Performance diagnostics on.");
  const record=()=>{
   if(recorded||ticket!==epoch||!publicHome()||!choice())return;
   const entry=performance.getEntriesByType("navigation")[0];
   if(entry&&entry.loadEventEnd>0){recorded=perf.record("nbl_home_public_load",performance.timeOrigin,entry.loadEventEnd);}
  };
  if(document.readyState==="complete")setTimeout(record,0);else addEventListener("load",()=>setTimeout(record,0),{once:true});
 }
 if(button&&status&&publicHome()){
  button.hidden=false;
  button.addEventListener("click",()=>{if(choice()){epoch++;save(false);perf.disable();render("Performance diagnostics off.");}else if(save(true)){void activate()}else render("Preference could not be saved.")});
  addEventListener("storage",e=>{if(e.key===key||e.key===null){if(!choice()){epoch++;perf.disable();render("Performance diagnostics off.")}else void activate()}});
  addEventListener("hashchange",()=>{if(!publicHome()){epoch++;perf.disable()}});
  render();if(choice())void activate();
 }
