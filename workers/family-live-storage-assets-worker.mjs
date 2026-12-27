// Private Family route for the existing website Worker; preserve ASSETS fallback.
// No deployment. Exact child path must have RUM/Zaraz excluded before activation.
import {proxyLiveFamilyStorage} from './family-live-storage-browser.mjs';
const API='/functions/v1/nbl-account/family/live-storage/',CHILD='/kidz-saved.html',COOKIE='__Host-nbl-family-storage';
const CSP="default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'self'; img-src 'self'; object-src 'none'; frame-src 'none'; frame-ancestors 'none'; form-action 'none'; base-uri 'none'";
const CHILD_HTML="<!doctype html>\n<html lang=\"en\">\n<head><meta charset=\"utf-8\"><meta name=\"viewport\" content=\"width=device-width, initial-scale=1\"><meta http-equiv=\"Content-Security-Policy\" content=\"default-src 'none'; script-src 'self'; connect-src 'self'; style-src 'self'; img-src 'self'; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'none'\"><meta name=\"referrer\" content=\"no-referrer\"><title>NBL Kidz saved learning</title><script type=\"module\" src=\"/kidz-saved-learning.mjs\"></script></head>\n<body><main id=\"stored-kidz\" aria-label=\"Saved learning\"></main><p><a href=\"/account.html?family_setup=1&amp;family_return=1\" rel=\"noreferrer\">Grown-up: return to adult account</a>. Free activities are always available separately.</p></body>\n</html>\n";
const blocked=()=>new Response('Saved learning is not available.',{status:404,headers:{'cache-control':'no-store','content-security-policy':CSP,'referrer-policy':'no-referrer','x-content-type-options':'nosniff'}});
export async function handleFamilyStorageAssets(req,env){
 const u=new URL(req.url);if(u.pathname===API.slice(0,-1)||u.pathname.startsWith(API))return u.origin==='https://newbeansland.org'?proxyLiveFamilyStorage(req,{enabled:env.NBL_FAMILY_LIVE_STORAGE_PROXY_ENABLED==='true',proxySecret:env.NBL_FAMILY_LIVE_STORAGE_PROXY_SECRET}):blocked();
 if(u.pathname==='/kidz-saved'||u.pathname.startsWith('/kidz-saved/')||u.pathname===CHILD){
  if(u.origin!=='https://newbeansland.org'||u.pathname!==CHILD)return blocked();
  // Cookie format is only a doorway check: every data read/save independently
  // verifies server session, exact consent and paid entitlement.
  const matches=(req.headers.get('cookie')||'').split(';').map(s=>s.trim()).filter(s=>s.startsWith(COOKIE+'='));
  if(env.NBL_FAMILY_LIVE_STORAGE_PROXY_ENABLED!=='true'||env.NBL_FAMILY_LIVE_CHILD_SURFACE_APPROVED!=='true'||req.method!=='GET'||u.search||matches.length!==1||!(/^[a-f0-9]{64}$/.test(matches[0].slice(COOKIE.length+1))))return blocked();
  const headers=new Headers({'content-type':'text/html; charset=utf-8'});headers.set('content-security-policy',CSP);headers.set('cache-control','no-store');headers.set('referrer-policy','no-referrer');headers.set('x-content-type-options','nosniff');headers.set('permissions-policy','camera=(), microphone=(), geolocation=(), payment=(), usb=()');return new Response(CHILD_HTML,{status:200,headers});
 }
 return env.ASSETS.fetch(req);
}
export default {fetch:handleFamilyStorageAssets};
