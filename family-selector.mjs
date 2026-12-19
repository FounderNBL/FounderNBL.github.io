// Nova — adult/child selector UX (Desk #151, contract Beans #642)
// DEV only: renders only with ?family_selector=dev. No charges, no child
// data, no fake profiles. Server (A.B. #642 host) is authority for identity,
// consent, household and meter; client sends intent only, never identity claims.
export const FAMILY_API_PATHS = Object.freeze({
  profiles: "/family/profiles",          // GET  guardian session -> {profiles:[{id,username,kind}]}
  createChild: "/family/children",       // POST {username, consent:true} guardian+fresh auth
  childSession: "/family/session/child", // POST {profileId} intent; server verifies household/consent
  adultSession: "/family/session/adult", // POST {} requires fresh guardian reauthentication server-side
});
export function selectorEnabled(search){return new URLSearchParams(search).get("family_selector")==="dev";}
export function validChildUsername(u){return /^[A-Za-z0-9_-]{3,30}$/.test(String(u||"").trim());}
export function createChildPayload(username,consent){
  if(!validChildUsername(username)) throw new Error("Child username must be 3-30 letters, numbers, underscores or hyphens. No email needed.");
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
  let mode="adult";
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
       <label>Child username <input name="username" autocomplete="off" minlength="3" maxlength="30" pattern="[A-Za-z0-9_-]{3,30}" required></label>
       <label><input type="checkbox" name="consent"> I am the guardian and I consent to creating this child profile.</label>
       <button type="submit">Create child profile</button>
     </form>
     <div data-role="profiles" aria-live="polite"></div>
     <button type="button" data-role="returnAdult" hidden>Return to adult account (reauthentication required)</button>
   </div>`;
  const q=s=>root.querySelector(`[data-role="${s}"]`);
  const status=q("status");
  const setMode=m=>{mode=m;q("adult").setAttribute("aria-pressed",String(m==="adult"));
    q("child").setAttribute("aria-pressed",String(m==="child"));
    q("childPanel").hidden=m!=="child";q("returnAdult").hidden=m!=="child";};
  q("adult").onclick=async()=>{ if(mode==="child"){ await returnAdult(); } else setMode("adult"); };
  q("child").onclick=async()=>{ setMode("child");
    try{ const data=await familyFetch(fetchImpl,apiBase,token,FAMILY_API_PATHS.profiles);
      q("profiles").textContent=(data.profiles||[]).filter(p=>p.kind==="child")
        .map(p=>"Child profile: "+p.username).join("\n")||"No child profiles yet.";
    }catch(e){ q("profiles").textContent="Child profiles are not available yet — the family service is still being connected. Nothing was created or charged."; } };
  q("createForm").onsubmit=async(ev)=>{ev.preventDefault();
    const fd=new FormData(ev.target);
    try{ const payload=createChildPayload(fd.get("username"),fd.get("consent")==="on");
      await familyFetch(fetchImpl,apiBase,token,FAMILY_API_PATHS.createChild,{method:"POST",body:JSON.stringify(payload)});
      status.textContent="Child profile created by guardian consent.";
    }catch(e){ status.textContent=e.message; } };
  async function returnAdult(){
    try{ if(reauthenticate) await reauthenticate(); // Clerk fresh sign-in; server also verifies freshness
      await familyFetch(fetchImpl,apiBase,token,FAMILY_API_PATHS.adultSession,{method:"POST",body:"{}"});
      setMode(nextMode(mode,"return_adult_reauthenticated")); status.textContent="Adult account.";
    }catch(e){ status.textContent="Reauthentication is required before returning to the adult account."; } }
  q("returnAdult").onclick=returnAdult;
  return {getMode:()=>mode,setMode};
}
