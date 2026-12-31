// Single browser-local editable project. Compare and mutate within one IDB transaction.
export function savedSlotIdentity(value){
 if(value===undefined||value===null)return null;
 return {token:typeof value.saveToken==='string'?value.saveToken:null,name:String(value.name??'')};
}
export function sameSavedSlot(a,b){
 return a===null&&b===null||!!a&&!!b&&a.token===b.token&&a.name===b.name;
}
// payload === null means delete. The caller must explicitly review the exact displayed slot.
export function mutateSavedSlot(db,expected,payload,{active=()=>true,register=()=>{},unregister=()=>{}}={}){
 if(!active())return Promise.reject(Error('Session closed.'));
 return new Promise((resolve,reject)=>{
  const tx=db.transaction('projects','readwrite'),store=tx.objectStore('projects');register(tx);
  let conflict=false,closed=false,request=store.get('latest');
  const finish=(fn,value)=>{unregister(tx);fn(value)};
  request.onsuccess=()=>{
   if(!active()){closed=true;tx.abort();return;}
   if(!sameSavedSlot(savedSlotIdentity(request.result),expected)){conflict=true;tx.abort();return;}
   if(payload===null)store.delete('latest');else store.put(payload,'latest');
  };
  tx.oncomplete=()=>finish(resolve);
  tx.onerror=()=>finish(reject,tx.error||Error('Local storage failed.'));
  tx.onabort=()=>finish(reject,conflict?Error('Saved slot changed in another tab. Review it before trying again.'):closed?Error('Session closed.'):Error('Local storage cancelled.'));
 });
}
