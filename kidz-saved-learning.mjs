// Child-only client: no Clerk/Beans scripts, adult bearer, local storage or model access.
const API='https://newbeansland.org/functions/v1/nbl-account/family/live-storage/';
export function createStoredKidzClient({origin=globalThis.location?.origin,fetcher=fetch}={}){
 if(origin!=='https://newbeansland.org')return null;
 async function call(action,body){const r=await fetcher(API+action,{method:'POST',credentials:'same-origin',redirect:'error',cache:'no-store',headers:{'content-type':'application/json'},body:JSON.stringify(body)});const x=await r.json().catch(()=>null);if(!r.ok||x?.ok!==true||x.storageOnly!==true||x.aiEnabled!==false||Object.hasOwn(x,'sessionToken'))throw Error('Saved progress is unavailable.');return x;}
 return {readProgress:()=>call('read-progress',{}),saveProgress:(activityKey,progress)=>call('save-progress',{activityKey,progress})};
}
// Mount only on a reviewed same-origin child-only surface with telemetry disabled.
// Never mount on adult pages or the existing connect-src none free doorway.
export function mountStoredKidzLearning({root,client,approvedChildSurface=false}={}){
 if(!root||!client||approvedChildSurface!==true||globalThis.location?.origin!=='https://newbeansland.org')return false;
 const el=(tag,t)=>{const x=document.createElement(tag);if(t)x.textContent=t;return x;};
 const title=el('h1','Letters practice'),status=el('p','Check saved progress'),list=el('div'),check=el('button','Load my progress');check.type='button';status.setAttribute('role','status');root.replaceChildren(title,status,check,list);
 let busy=false,ready=false,done=new Set();
 function render(){list.replaceChildren();for(const l of 'abcdefghijklmnopqrstuvwxyz'){const b=el('button',l.toUpperCase()+(done.has(l)?' ✓':''));b.type='button';b.disabled=busy||!ready;b.onclick=async()=>{if(busy||!ready)return;busy=true;render();try{const r=await client.saveProgress('letters.'+l,{complete:true});if(r.ok!==true)throw Error();done.add(l);status.textContent='Saved letter '+l.toUpperCase()+'.';}catch{ready=false;status.textContent='Saved progress unavailable. Free activities remain available.';}finally{busy=false;render();}};list.append(b);}}
 check.onclick=async()=>{if(busy)return;busy=true;try{const r=await client.readProgress();if(!Array.isArray(r.progress))throw Error();done=new Set(r.progress.filter(x=>/^letters\.[a-z]$/.test(x.activityKey)&&x.progress?.complete===true).map(x=>x.activityKey.slice(-1)));ready=true;status.textContent='Saved learning progress loaded.';}catch{ready=false;status.textContent='Saved progress unavailable. Free activities remain available.';}finally{busy=false;render();}};
 render();return true;
}

if(typeof document!=='undefined'&&globalThis.location?.pathname==='/kidz-saved.html'){const root=document.getElementById('stored-kidz');const client=createStoredKidzClient();if(root&&client)mountStoredKidzLearning({root,client,approvedChildSurface:true});}
