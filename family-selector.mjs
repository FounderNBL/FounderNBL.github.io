// Nova — adult/child selector UX (Desk #151, contract Beans #642)
// DEV only: renders only with ?family_selector=dev. No charges, no child
// data, no fake profiles. Server (A.B. #642 host) is authority for identity,
// consent, household and meter; client sends intent only, never identity claims.
export const FAMILY_API_PATHS = Object.freeze({
  profiles: "/family/profiles",          // GET  guardian session -> {profiles:[{id,username,kind}]}
  createChild: "/family/children",       // POST {username, consent:true} intent only; host MUST verify guardian/household consent receipt server-side, never trust the checkbox
  childSession: "/family/session/child", // POST {profileId} intent; server verifies household/consent
  adultSession: "/family/session/adult", // POST {} requires fresh guardian reauthentication server-side
});
// The normal Account bridge is production-facing; a query parameter alone
// must never route DEV profile intent or credentials to it. Only a local,
// explicitly synthetic fixture bridge is accepted until a paired Family DEV
// host is independently approved. No remote preview or live origin qualifies.
function loopbackOrigin(value){
  try{const u=new URL(value);return u.protocol==="http:"&&
    (u.hostname==="localhost"||u.hostname==="127.0.0.1"||u.hostname==="[::1]")&&
    !u.username&&!u.password&&u.pathname==="/"&&!u.search&&!u.hash;}catch{return false;}
}
export function selectorEnabled(search,origin=globalThis.location?.origin){
  return new URLSearchParams(search).get("family_selector")==="dev"&&loopbackOrigin(origin);
}
export function selectorApiReady(apiBase,origin,syntheticFixture){
  if(syntheticFixture!==true||!loopbackOrigin(origin)||typeof apiBase!=="string"||/[\s\\]/.test(apiBase))return false;
  try{const u=new URL(apiBase);return loopbackOrigin(u.origin)&&
    !u.username&&!u.password&&!u.search&&!u.hash&&u.pathname==="/functions/v1/nbl-account";}
  catch{return false;}
}
// Must match Beans #642 server handle exactly: /^[a-z][a-z0-9_]{2,23}$/
export function validChildUsername(u){return /^[a-z][a-z0-9_]{2,23}$/.test(String(u||"").trim());}
export function createChildPayload(username,consent){
  if(!validChildUsername(username)) throw new Error("Child username must start with a lowercase letter and be 3-24 lowercase letters, numbers or underscores. No email needed.");
  if(consent!==true) throw new Error("Guardian consent is required before creating a child profile.");
  return {username:String(username).trim(),consent:true};
}
// State machine: adult -> child (server session), child -> adult ONLY via reauth.
export function nextMode(mode,action){
  if(mode==="adult"&&action==="enter_child") return "child";
  if(mode==="child"&&action==="return_adult_reauthenticated") return "adult";
  if(mode==="child"&&action==="return_adult") throw new Error("Reauthentication required before returning to the adult account.");
  return mode;
}
// Chooser visibility is NOT authenticated mode: opening the child chooser
// (or a failed child-session exchange) must leave the adult session active;
// only a successful server exchange changes mode (Counsel Desk #151).
export function selectorView(mode,chooserOpen){
  return {adultPressed:mode==="adult",childPressed:mode==="child",
    childPanelHidden:!(chooserOpen||mode==="child"),returnAdultHidden:mode!=="child"};
}
export async function familyFetch(fetchImpl,apiBase,token,path,options={},context={}){
  if(!selectorApiReady(apiBase,context.origin,context.syntheticFixture)||
    !Object.values(FAMILY_API_PATHS).includes(path))
    throw new Error("The paired synthetic Family service is not available.");
  const t=await token(); if(!t) throw new Error("Your sign-in session is not available.");
  const r=await fetchImpl(new URL(apiBase).href+path,{...options,cache:"no-store",redirect:"error",credentials:"omit",
    headers:{Accept:"application/json",...(options.body?{"Content-Type":"application/json"}:{}),Authorization:"Bearer "+t}});
  const p=await r.json().catch(()=>({}));
  if(!r.ok||p?.ok!==true) throw new Error("Family profile service did not confirm the operation. Nothing was confirmed.");
  return p;
}
export function mountFamilySelector({root,fetchImpl=fetch,apiBase,token,origin=globalThis.location?.origin,syntheticFixture=false,installChildSession,reauthenticate}){
  if(!root||!selectorApiReady(apiBase,origin,syntheticFixture)||typeof token!=="function")return null;
  const call=(path,options={})=>familyFetch(fetchImpl,apiBase,token,path,options,{origin,syntheticFixture});
  // #642 currently returns profile and meter metadata but no usable child
  // session credential. Never treat that response as a real session switch.
  // An independently verified synthetic client must actually install the
  // returned scoped session before this UI can change modes.
  const childReady=typeof installChildSession==="function"&&typeof reauthenticate==="function";
  let mode="adult"; let chooserOpen=false; let busy=false;
  root.innerHTML=`
   <h2>Family profiles <span aria-label="development preview">(synthetic DEV preview)</span></h2>
   <p class="status" data-role="status">Adult account. Child profiles have separate allowances and history, and never use the adult allowance.</p>
   <div class="row" role="group" aria-label="Choose profile type">
     <button type="button" data-role="adult" aria-pressed="true">Adult</button>
     <button type="button" data-role="child" aria-pressed="false">Child</button>
   </div>
   <div data-role="childPanel" hidden>
     <p class="status">A guardian creates each child profile with a username only — no child email, no shared password. Parents can review child activity.</p>
     <form data-role="createForm">
       <label>Child username <input name="username" autocomplete="off" minlength="3" maxlength="24" pattern="[a-z][a-z0-9_]{2,23}" title="Start with a lowercase letter; 3-24 lowercase letters, numbers or underscores." required></label>
       <label><input type="checkbox" name="consent"> I am the guardian and I consent to creating this child profile.</label>
       <button type="submit">Create child profile</button>
     </form>
     <div data-role="profiles" aria-live="polite"></div>
     <button type="button" data-role="returnAdult" hidden>Return to adult account (reauthentication required)</button>
   </div>`;
  const q=s=>root.querySelector(`[data-role="${s}"]`);
  const status=q("status");
  const render=()=>{const v=selectorView(mode,chooserOpen);
    q("adult").setAttribute("aria-pressed",String(v.adultPressed));
    q("child").setAttribute("aria-pressed",String(v.childPressed));
    q("childPanel").hidden=v.childPanelHidden;q("returnAdult").hidden=v.returnAdultHidden;q("createForm").hidden=mode!=="adult";};
  const setMode=m=>{mode=m; if(m==="adult") chooserOpen=false; render();};
  q("adult").onclick=async()=>{ if(mode==="child"){ await returnAdult(); } else { chooserOpen=false; render(); } };
  async function refreshProfiles(){
    const box=q("profiles"); box.textContent="";
    try{ const data=await call(FAMILY_API_PATHS.profiles);
      const kids=(data.profiles||[]).filter(p=>p.kind==="child");
      if(!kids.length){ box.textContent="No child profiles yet."; return; }
      for(const p of kids){ const b=document.createElement("button"); b.type="button";
        b.textContent="Use child profile: "+p.username;
        b.disabled=!childReady;
        if(!childReady)b.title="Child session connection is not available yet.";
        b.onclick=async()=>{
          if(!childReady||busy||mode!=="adult")return;
          busy=true;
          try{
            const data=await call(FAMILY_API_PATHS.childSession,{method:"POST",body:JSON.stringify({profileId:p.id})});
            if(data.mode!=="child"||data.profile?.id!==p.id||data.profile?.kind!=="child"||
               data.meter?.profileId!==p.id||data.meter?.assistant!=="beans_kids"||
               typeof data.meter?.householdId!=="string"||!data.meter.householdId||
               !Number.isSafeInteger(data.sessionExpiresAt)||data.sessionExpiresAt<=Date.now()||
               typeof data.sessionToken!=="string"||!/^[a-f0-9]{64}$/i.test(data.sessionToken)||
               await installChildSession(data)!==true)
              throw new Error("Child session was not installed.");
            setMode(nextMode(mode,"enter_child")); box.textContent="";
            status.textContent="Child profile: "+p.username+". Separate allowance and history.";
          }catch(e){ status.textContent="Child session could not be confirmed. Adult mode remains selected."; }
          finally{busy=false;}
        };
        box.appendChild(b); }
    }catch(e){ box.textContent="Child profiles are not available yet — the family service is still being connected. Nothing was created or charged."; } }
  q("child").onclick=async()=>{ if(busy||mode!=="adult")return; chooserOpen=true; render(); await refreshProfiles(); };
  q("createForm").onsubmit=async(ev)=>{ev.preventDefault();
    if(mode!=="adult"||busy)return;
    busy=true;
    try{ const fd=new FormData(ev.target); const payload=createChildPayload(fd.get("username"),fd.get("consent")==="on");
      const data=await call(FAMILY_API_PATHS.createChild,{method:"POST",body:JSON.stringify(payload)});
      if(data.profile?.kind!=="child"||data.profile?.username!==payload.username||!data.profile?.id)
        throw new Error("Child profile creation was not confirmed.");
      status.textContent="Synthetic child profile created after verified guardian consent."; await refreshProfiles();
    }catch(e){ status.textContent=e.message; }finally{busy=false;} };
  async function returnAdult(){
    if(mode!=="child"||busy)return;
    busy=true;
    try{ if(!childReady||await reauthenticate()!==true)throw new Error("Reauthentication required.");
      const data=await call(FAMILY_API_PATHS.adultSession,{method:"POST",body:"{}"});
      if(data.mode!=="adult")throw new Error("Adult session was not confirmed.");
      setMode(nextMode(mode,"return_adult_reauthenticated")); status.textContent="Adult account.";
    }catch(e){ status.textContent="Reauthentication is required before returning to the adult account."; }
    finally{busy=false;} }
  q("returnAdult").onclick=returnAdult;
  render();
  return {getMode:()=>mode,isChooserOpen:()=>chooserOpen};
}
