// Transient browser-owned download/preview of an EXISTING Studio job.
// No new generation, checkout, or new retained server copy.
const MAX_IMAGE=24*1024*1024,MAX_VIDEO=35_000_000;
const API="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-studios";
const UUID=/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const previews=new Map();
async function detectType(blob){
  const bytes=new Uint8Array(await blob.slice(0,16).arrayBuffer());
  const ascii=(start,len)=>String.fromCharCode(...bytes.slice(start,start+len));
  if(bytes.length>=8&&[137,80,78,71,13,10,26,10].every((b,i)=>bytes[i]===b))return "image/png";
  if(bytes.length>=3&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255)return "image/jpeg";
  if(bytes.length>=12&&ascii(0,4)==="RIFF"&&ascii(8,4)==="WEBP")return "image/webp";
  if(bytes.length>=8&&ascii(4,4)==="ftyp")return "video/mp4";
  if(bytes.length>=4&&[26,69,223,163].every((b,i)=>bytes[i]===b))return "video/webm";
  return "";
}
export async function fetchOwnedStudioOutput(taskId,getToken,isCurrent=()=>true,fetcher=fetch,action="my_creation_download"){
  if(!["my_creation_download","still_download"].includes(action))throw Error("Unverified download route.");
  if(!UUID.test(taskId||"")||!isCurrent())throw Error("Select your own existing creation.");
  const token=await getToken();if(!token||!isCurrent())throw Error("Sign in again.");
  const r=await fetcher(API,{method:"POST",credentials:"omit",cache:"no-store",redirect:"error",
    headers:{"content-type":"application/json","authorization":"Bearer "+token},body:JSON.stringify({action,taskId})});
  if(!isCurrent()){try{await r.body?.cancel()}catch{}throw Error("Your NBL account changed.");}
  return r;
}
async function mediaBlob(res,kind,isCurrent){
  const cap=kind==="image"?MAX_IMAGE:kind==="video"?MAX_VIDEO:0;
  if(!res?.ok||!isCurrent()||!cap){try{await res?.body?.cancel()}catch{}throw Error("This existing file is unavailable or expired. No replacement was generated.");}
  const length=res.headers.get("Content-Length");
  if(length!==null&&(!/^\d+$/.test(length)||Number(length)<1||Number(length)>cap)){try{await res.body?.cancel()}catch{}throw Error("Generated file is too large or incomplete.");}
  if(!res.body)throw Error("The output is unavailable.");
  const reader=res.body.getReader(),chunks=[];let size=0;
  try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>cap||!isCurrent()){await reader.cancel();throw Error("File too large or account changed.");}chunks.push(value);}}
  catch(error){try{await reader.cancel()}catch{}throw error;}finally{reader.releaseLock();}
  if(!size||length!==null&&Number(length)!==size||!isCurrent())throw Error("The output is incomplete or account changed.");
  const raw=new Blob(chunks),type=await detectType(raw),claimed=(res.headers.get("Content-Type")||"").split(";")[0].toLowerCase();
  if(!type.startsWith(kind+"/")||claimed&&claimed!=="application/octet-stream"&&claimed!==type)throw Error("The provider returned an unsupported media file.");
  if(!isCurrent())throw Error("Your NBL account changed.");
  return new Blob([raw],{type});
}
export function clearGeneratedOutput(container){
  for(const [host,url] of previews){
    if(host!==container&&!container.contains(host))continue;
    for(const m of host.querySelectorAll("video,audio,img")){if(m.pause)m.pause();m.removeAttribute("src");if(m.load)m.load();}
    URL.revokeObjectURL(url);previews.delete(host);
    if(host!==container)host.replaceChildren();
  }
  container.replaceChildren();
}
export async function renderOwnedStudioResult(container,{taskId,kind,getToken,isCurrent=()=>true,fetcher=fetch,saveMedia,downloadAction="my_creation_download"}={}){
  const valid=()=>container.isConnected&&isCurrent();
  if(!valid())throw Error("Your NBL account changed.");
  clearGeneratedOutput(container);
  const blob=await mediaBlob(await fetchOwnedStudioOutput(taskId,getToken,valid,fetcher,downloadAction),kind,valid);
  if(!valid())throw Error("Your NBL account changed.");
  const href=URL.createObjectURL(blob);previews.set(container,href);
  const media=document.createElement(kind==="image"?"img":"video");
  media.src=href;media.style.maxWidth="100%";
  if(kind==="video"){media.controls=true;media.playsInline=true;media.preload="metadata";}else media.alt="Your generated image";
  const link=document.createElement("a");link.href=href;link.download="nbl-studio-"+taskId+"."+(blob.type==="image/jpeg"?"jpg":blob.type.split("/")[1]);link.textContent="Download existing file";
  container.append(media,link);
  attachGeneratedSave(container,link,null,kind,{ownedBlob:blob,isCurrent:()=>valid()&&container.contains(link),saveMedia});
  return {media,link};
}
export function attachGeneratedSave(container,anchor,outputUrl,kind,{ownerDownload,ownedBlob,isCurrent=()=>true,saveMedia}={}){
  if(!container?.contains(anchor)||!["image","video"].includes(kind))return;
  const button=document.createElement("button");button.type="button";
  button.textContent=kind==="image"?"Save image to Still library":"Save video to Still library";
  button.style.margin="8px 6px 8px 0";
  const status=document.createElement("span");status.setAttribute("role","status");status.setAttribute("aria-live","polite");status.style.display="block";
  container.append(button,status);
  button.addEventListener("click",async()=>{
    if(!container.contains(anchor)||button.disabled||!isCurrent())return;
    button.disabled=true;status.textContent="Copying this existing result to your local Still library...";
    try{
      let blob=ownedBlob;
      if(!blob){
        let signedStore=false,u;
        try{u=new URL(outputUrl);signedStore=u.origin==="https://tvypdakofcrlvnwporhh.supabase.co"&&u.pathname.startsWith("/storage/v1/object/sign/nbl-studios-google-private/")&&u.searchParams.getAll("token").length===1&&!!u.searchParams.get("token")&&!u.username&&!u.password;}catch{}
        const res=signedStore?await fetch(u.href,{method:"GET",credentials:"omit",mode:"cors",cache:"no-store",redirect:"error"}):typeof ownerDownload==="function"?await ownerDownload():null;
        blob=await mediaBlob(res,kind,isCurrent);
      }
      if(!isCurrent()||!blob.type.startsWith(kind+"/"))throw Error("Your NBL account changed or output is unavailable.");
      const save=saveMedia||(await import("/studio/still-media-library.mjs")).saveStillMedia;
      if(!isCurrent())throw Error("Your NBL account changed.");
      const ext=blob.type==="image/jpeg"?"jpg":blob.type.split("/")[1];
      await save(blob,{name:"still-generated-"+Date.now()+"."+ext});
      if(!isCurrent())return;
      status.textContent="Saved in this browser's Still library. No cloud backup, new generation or publication.";
      const a=document.createElement("a");a.href="/still.html#still-local-heading";a.target="_blank";a.rel="noopener noreferrer";a.textContent="Open Still library";container.append(a);
    }catch(err){
      if(!isCurrent())return;
      status.textContent="Could not copy into Still: "+(err?.message||"The file is unavailable.")+" Save the existing file if available; do not regenerate automatically.";
      button.disabled=false;
    }
  });
}
