// Original NBL Still Local Motion planning rail. Data only; no provider, funding, or execution grants.
export const LOCAL_MOTION_FORMATS=Object.freeze({"16:9":Object.freeze([960,540]),"9:16":Object.freeze([540,960]),"1:1":Object.freeze([720,720])});
export const LOCAL_MOTION_KINDS=Object.freeze(["title","neighborhood","steps","lesson","storybook","closing"]);
export const LOCAL_MOTION_PALETTES=Object.freeze(["nbl","community","kidz","grey"]);
export const LOCAL_MOTION_FPS=24;
const own=(o,k)=>Object.hasOwn(o,k);
const exact=(o,keys)=>o!==null&&typeof o==="object"&&!Array.isArray(o)&&Object.keys(o).length===keys.length&&keys.every(k=>own(o,k));
const text=(v,min,max)=>typeof v==="string"&&v.trim()===v&&v.length>=min&&v.length<=max&&!/[\u0000-\u001f\u007f]/.test(v)&&!/[\ud800-\udfff]/u.test(v);
export function normalizeLocalMotionPlan(input){
 if(!exact(input,["version","format","palette","scenes"])||input.version!==1||typeof input.format!=="string"||!own(LOCAL_MOTION_FORMATS,input.format)||!LOCAL_MOTION_PALETTES.includes(input.palette)||
  !Array.isArray(input.scenes)||input.scenes.length<1||input.scenes.length>8)throw Error("invalid_motion_plan");
 let seconds=0;
 const scenes=input.scenes.map(s=>{
  if(!exact(s,["kind","seconds","title","caption"])||!LOCAL_MOTION_KINDS.includes(s.kind)||!Number.isInteger(s.seconds)||s.seconds<2||s.seconds>8||!text(s.title,1,52)||!text(s.caption,0,100))throw Error("invalid_motion_scene");
  seconds+=s.seconds;return Object.freeze({kind:s.kind,seconds:s.seconds,title:s.title,caption:s.caption});
 });
 if(seconds>30)throw Error("motion_duration_limit");
 return Object.freeze({version:1,format:input.format,palette:input.palette,scenes:Object.freeze(scenes)});
}
export function describeLocalMotionPlan(input){
 const plan=normalizeLocalMotionPlan(input);
 const [width,height]=LOCAL_MOTION_FORMATS[plan.format],seconds=plan.scenes.reduce((n,s)=>n+s.seconds,0);
 return Object.freeze({plan,width,height,fps:LOCAL_MOTION_FPS,seconds,frames:seconds*LOCAL_MOTION_FPS,audio:false,providerRequests:0,executionAuthorized:false,hostStatus:"unconfigured"});
}
