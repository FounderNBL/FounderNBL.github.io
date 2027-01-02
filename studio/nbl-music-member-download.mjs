// Official downloads only through canonical LOCKE asset_url. No raw public audio
// fallback, no checkout, no storage of signed links or client supplied asset path.
export const DOWNLOAD_ENDPOINT="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/locke-door";
export function musicAssetKey(track){
 const id=track?.id;
 if(typeof id!=="string"||!/^[a-z0-9]+(?:-[a-z0-9]+)*$/.test(id))return null;
 const expect="MUSIC."+id.replaceAll("-","_").toUpperCase();
 return track.downloadAsset===expect?expect:null;
}
export function validateMusicDelivery(payload,key){
 if(payload?.assetKey!==key||payload.deliveryMode!=="signed_download"||!["audio/mpeg","audio/mp4","audio/wav","video/mp4"].includes(payload.mimeType)
  ||!Number.isInteger(payload.expiresIn)||payload.expiresIn<15||payload.expiresIn>60)throw Error("Unverified music delivery.");
 let url;try{url=new URL(payload.url)}catch{throw Error("Unverified music delivery.")}
 if(url.protocol!=="https:"||url.hostname!=="tvypdakofcrlvnwporhh.supabase.co"||url.port||url.username||url.password||url.hash
  ||!url.pathname.startsWith("/storage/v1/object/sign/nbl-music-masters/")||url.searchParams.getAll("token").length!==1||!url.searchParams.get("token")
  ||!url.searchParams.has("download"))throw Error("Unverified music delivery.");
 return url.href;
}
export async function requestMusicDownload({track,getClerk,getToken,isCurrent,fetcher=fetch}){
 const key=musicAssetKey(track);if(!key)throw Error("Paid downloads are not open for this release.");
 const clerk=await getClerk();const who=()=>clerk?.isSignedIn&&clerk?.session?String(clerk.user?.id||clerk.session.user?.id||""):"";
 const owner=who();if(!owner)throw Error("Sign in to your NBL account.");
 const token=await getToken();
 if(!token||owner!==who()||!isCurrent())throw Error("Your session or track changed.");
 const res=await fetcher(DOWNLOAD_ENDPOINT,{method:"POST",headers:{"content-type":"application/json",authorization:"Bearer "+token},
  cache:"no-store",redirect:"error",body:JSON.stringify({operation:"asset_url",assetKey:key})});
 const payload=await res.json().catch(()=>({}));
 if(owner!==who()||!isCurrent())throw Error("Your session or track changed.");
 if(!res.ok)throw Error(res.status===403?"An eligible paid NBL membership is required.":res.status===401?"Sign in to your NBL account.":"This download is not available yet.");
 return validateMusicDelivery(payload,key);
}
