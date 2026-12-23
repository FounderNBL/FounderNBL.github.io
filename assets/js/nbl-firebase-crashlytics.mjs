// Firebase Web Crashlytics public preview; isolated opt-in diagnostic pilot.
const SDK="https://www.gstatic.com/firebasejs/13.4.0/";
export const websiteConfig=Object.freeze({apiKey:"AIzaSyAX67NUg_cEMQwAjpftE5G8upaNn_M1QvI",projectId:"project-e2272e79-b25e-4100-908",appId:"1:956070126246:web:ba503eba42d0f642980a67",messagingSenderId:"956070126246"});
export const loadSdk=async()=>{const [app,crash]=await Promise.all([import(SDK+"firebase-app.js"),import(SDK+"firebase-crashlytics.js")]);return {app,crash}};
export function createWebsiteCrashProbe({load=loadSdk,allowed=()=>false}={}){
 let attempted=false;
 return async function run(){
  if(attempted||allowed()!==true)return {status:"BLOCKED"};
  attempted=true;
  try{
   const {app,crash}=await load();
   if(allowed()!==true)return {status:"BLOCKED"};
   const name="nbl-website-crash-pilot";
   const existing=app.getApps().find(a=>a.name===name);
   if(existing&&(existing.options.appId!==websiteConfig.appId||existing.options.projectId!==websiteConfig.projectId))return {status:"APP_MISMATCH"};
   const instance=existing||app.initializeApp(websiteConfig,name);
   const client=crash.getCrashlytics(instance,{captureUnhandledErrors:false,enableGlobalLogProvider:false,appVersion:"nbl-website-crash-pilot-20261208"});
   crash.recordError(client,new Error("NBL_WEBSITE_CONTROLLED_TEST_20261208"));
   await crash.flush(client);
   return {status:"SUBMITTED_UNVERIFIED"};
  }catch{return {status:"SDK_OR_TRANSPORT_FAILED"}}
 };
}
