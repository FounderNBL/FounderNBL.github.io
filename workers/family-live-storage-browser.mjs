// Future public storage-only first-party Worker proxy, source-only default off.
// Requires separately reviewed private server-to-server proof; never expose token.
const ORIGIN='https://newbeansland.org',UPSTREAM='https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-account/family/live-storage/';
const PREFIX='/functions/v1/nbl-account/family/live-storage/',COOKIE='__Host-nbl-family-storage';
const TOKEN=/^[a-f0-9]{64}$/,actions=new Set(['profiles','review','enroll','open-session','return-parent','read-progress','save-progress','revoke','delete','checkout','billing-status']);
const childActions=new Set(['read-progress','save-progress']);
function response(body,status=200,extra={}){return new Response(JSON.stringify(body),{status,headers:{'content-type':'application/json','cache-control':'no-store',...extra}});}
const deny=(status=403)=>response({ok:false,code:'FAMILY_STORAGE_BROWSER_DENIED'},status);
function cookieFrom(req){
 const matches=(req.headers.get('cookie')||'').split(';').map(x=>x.trim()).filter(x=>x.startsWith(COOKIE+'='));
 const token=matches.length===1?matches[0].slice(COOKIE.length+1):null;
 return {present:matches.length>0,token:TOKEN.test(token??'')?token:null};
}
const cookie=(token,age)=>COOKIE+'='+token+'; Path=/; Secure; HttpOnly; SameSite=Strict; Max-Age='+age;
export async function proxyLiveFamilyStorage(req,{enabled=false,proxySecret,fetcher=fetch,now=Date.now()}={}){
 const u=new URL(req.url),action=u.pathname.startsWith(PREFIX)?u.pathname.slice(PREFIX.length):'';
 if(enabled!==true||!TOKEN.test(proxySecret??'')||u.origin!==ORIGIN||u.search||req.method!=='POST'||!actions.has(action))return deny(404);
 if(req.headers.get('origin')!==ORIGIN||(req.headers.has('sec-fetch-site')&&req.headers.get('sec-fetch-site')!=='same-origin')||
 req.headers.has('x-nbl-family-storage-proxy')||req.headers.has('x-nbl-child-session'))return deny();
 if(!/^application\/json(?:\s*;|$)/i.test(req.headers.get('content-type')??''))return deny(415);
 const cred=cookieFrom(req),bearer=req.headers.get('authorization');
 if(cred.present&&!cred.token)return deny(401);
 const headers={accept:'application/json','content-type':'application/json','origin':ORIGIN,'x-nbl-family-storage-proxy':proxySecret};
 if(childActions.has(action)){
  if(!cred.token||bearer)return deny(401);headers['x-nbl-child-session']=cred.token;
 }else if(action==='return-parent'){
  if(!cred.token||!/^Bearer [^\s]+$/.test(bearer??''))return deny(401);headers['x-nbl-child-session']=cred.token;headers.authorization=bearer;
 }else{
  if(cred.present||!/^Bearer [^\s]+$/.test(bearer??''))return deny(401);headers.authorization=bearer;
 }
 if(!req.body||Number(req.headers.get('content-length')||0)>4096)return deny(413);
 const reader=req.body.getReader(),parts=[];let total=0;
 while(true){const part=await reader.read();if(part.done)break;total+=part.value.byteLength;if(total>4096){await reader.cancel();return deny(413);}parts.push(part.value);}
 const bytes=new Uint8Array(total);let offset=0;for(const chunk of parts){bytes.set(chunk,offset);offset+=chunk.byteLength;}
 let upstream,payload;
 try{upstream=await fetcher(UPSTREAM+action,{method:'POST',headers,body:bytes,redirect:'manual',cache:'no-store'});if(upstream.status>=300&&upstream.status<400)return deny(503);payload=await upstream.json();}catch{return deny(503);}
 if(!upstream.ok||payload?.ok!==true)return deny(upstream.status>=400&&upstream.status<500?upstream.status:503);
 if(payload.storageOnly!==true||payload.aiEnabled!==false)return deny(503);
 if(action==='open-session'){
  const expiry=payload.sessionExpiresAt;
  if(payload.mode!=='child'||!TOKEN.test(payload.sessionToken??'')||!Number.isSafeInteger(expiry)||expiry<=now||expiry>now+30*60000||!(/^[a-f0-9-]{36}$/i.test(payload.profileId??'')))return deny(503);
  return response({ok:true,mode:'child',profileId:payload.profileId,sessionExpiresAt:expiry,sessionCookieIssued:true,storageOnly:true,aiEnabled:false},200,{'set-cookie':cookie(payload.sessionToken,Math.floor((expiry-now)/1000))});
 }
 if(Object.hasOwn(payload,'sessionToken'))return deny(503);
 if(action==='return-parent'){if(payload.mode!=='adult')return deny(503);return response({ok:true,mode:'adult',storageOnly:true,aiEnabled:false},200,{'set-cookie':cookie('',0)});}
 return response(payload,upstream.status);
}
