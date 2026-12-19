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
export function selectorEnabled(search){return new URLSearchParams(search).get("family_selector")==="dev";}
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
export async function familyFetch(fetchImpl,apiBase,token,path,options={}){
  const t=await token(); if(!t) throw new Error("Your sign-in session is not available.");
  const r=await fetchImpl(apiBase+path,{...options,cache:"no-store",
    headers:{Accept:"application/json",...(options.body?{"Content-Type":"application/json"}:{}),Authorization:"Bearer "+t}});
  const p=await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(p.message||"Family profile service is not available yet.");
  return p;
}
export function mountFamilySelector({root,fetchImpl=fetch,apiBase,token,reauthenticate}){
  if(!root) return null;
  let mode="adult"; let chooserOpen=false;
  root.innerHTML=`
   <h2>Family profiles <span aria-label="development preview">(DEV preview)</span></h2>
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
    q("childPanel").hidden=v.childPanelHidden;q("returnAdult").hidden=v.returnAdultHidden;};
  const setMode=m=>{mode=m; if(m==="adult") chooserOpen=false; render();};
  q("adult").onclick=async()=>{ if(mode==="child"){ await returnAdult(); } else { chooserOpen=false; render(); } };
  async function refreshProfiles(){
    const box=q("profiles"); box.textContent="";
    try{ const data=await familyFetch(fetchImpl,apiBase,token,FAMILY_API_PATHS.profiles);
      const kids=(data.profiles||[]).filter(p=>p.kind==="child");
      if(!kids.length){ box.textContent="No child profiles yet."; return; }
      for(const p of kids){ const b=document.createElement("button"); b.type="button";
        b.textContent="Use child profile: "+p.username;
        b.onclick=async()=>{ try{
            await familyFetch(fetchImpl,apiBase,token,FAMILY_API_PATHS.childSession,{method:"POST",body:JSON.stringify({profileId:p.id})});
            setMode(nextMode(mode,"enter_child")); status.textContent="Child profile: "+p.username+". Separate allowance and history.";
          }catch(e){ status.textContent="That child profile could not be opened. Nothing was changed."; } };
        box.appendChild(b); }
    }catch(e){ box.textContent="Child profiles are not available yet — the family service is still being connected. Nothing was created or charged."; } }
  q("child").onclick=async()=>{ chooserOpen=true; render(); await refreshProfiles(); };
  q("createForm").onsubmit=async(ev)=>{ev.preventDefault();
    const fd=new FormData(ev.target);
    try{ const payload=createChildPayload(fd.get("username"),fd.get("consent")==="on");
      await familyFetch(fetchImpl,apiBase,token,FAMILY_API_PATHS.createChild,{method:"POST",body:JSON.stringify(payload)});
      status.textContent="Child profile created by guardian consent."; await refreshProfiles();
    }catch(e){ status.textContent=e.message; } };
  async function returnAdult(){
    try{ if(reauthenticate) await reauthenticate(); // Clerk fresh sign-in; server also verifies freshness
      await familyFetch(fetchImpl,apiBase,token,FAMILY_API_PATHS.adultSession,{method:"POST",body:"{}"});
      setMode(nextMode(mode,"return_adult_reauthenticated")); status.textContent="Adult account.";
    }catch(e){ status.textContent="Reauthentication is required before returning to the adult account."; } }
  q("returnAdult").onclick=returnAdult;
  render();
  return {getMode:()=>mode,isChooserOpen:()=>chooserOpen,setMode};
}
