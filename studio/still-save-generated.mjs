// Opt-in local copy of an ALREADY generated Studio result. This never submits a generation
// or charges a user. It fetches only trusted signed NBL output URLs on a user click.
const MAX_IMAGE=24*1024*1024,MAX_VIDEO=100*1024*1024;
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
const API="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-studios";
export async function fetchOwnedStudioOutput(taskId,getToken,isCurrent=()=>true,fetcher=fetch){
  if(!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(taskId||"")||!isCurrent())throw Error("Select your own existing creation.");
  const token=await getToken();if(!token||!isCurrent())throw Error("Sign in again.");
  const r=await fetcher(API,{method:"POST",credentials:"omit",cache:"no-store",redirect:"error",
    headers:{"content-type":"application/json","authorization":"Bearer "+token},body:JSON.stringify({action:"my_creation_download",taskId})});
  if(!isCurrent())throw Error("Your NBL account changed.");
  return r;
}
export function attachGeneratedSave(container,anchor,outputUrl,kind,{ownerDownload,isCurrent=()=>true}={}){
  if(!container?.contains(anchor)||!["image","video"].includes(kind))return;
  const button=document.createElement("button");button.type="button";
  button.textContent=kind==="image"?"Save image to Still library":"Save video to Still library";
  button.style.margin="8px 6px 8px 0";
  const status=document.createElement("span");status.setAttribute("role","status");status.setAttribute("aria-live","polite");
  status.style.display="block";
  container.append(button,status);
  button.addEventListener("click",async()=>{
    if(!container.contains(anchor)||button.disabled||!isCurrent())return;
    button.disabled=true;status.textContent="Copying this existing result to your local Still library...";
    try{
      const u=new URL(outputUrl);
      const signedStore=u.origin==="https://tvypdakofcrlvnwporhh.supabase.co"&&u.pathname.startsWith("/storage/v1/object/sign/nbl-studios-google-private/")&&u.searchParams.getAll("token").length===1&&!!u.searchParams.get("token");
      const res=signedStore?await fetch(u.href,{method:"GET",credentials:"omit",mode:"cors",cache:"no-store",redirect:"error"}):
        typeof ownerDownload==="function"?await ownerDownload():null;
      if(!res?.ok||!isCurrent())throw Error("This existing output is unavailable. Refresh the signed job or download it manually.");
      const cap=kind==="image"?MAX_IMAGE:MAX_VIDEO;
      const length=res.headers.get("Content-Length");if(length!==null&&Number(length)>cap)throw Error("Generated file is too large for the local Still library.");
      if(!res.body)throw Error("The output is unavailable.");
      const reader=res.body.getReader(),chunks=[];let size=0;
      try{while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>cap||!isCurrent()){await reader.cancel();throw Error("File too large or account changed.");}chunks.push(value);}}finally{reader.releaseLock();}
      const file=new Blob(chunks,{type:res.headers.get("Content-Type")||""});
      if(file.size<1||file.size>cap)throw Error("Generated file is empty or exceeds Still's local storage limit.");
      const type=await detectType(file);
      if(kind==="image"&&!type.startsWith("image/")||kind==="video"&&!type.startsWith("video/"))
        throw Error("The provider returned a format Still cannot store. Download and convert it before importing.");
      const ext=type==="image/jpeg"?"jpg":type.split("/")[1];
      const {saveStillMedia}=await import("/studio/still-media-library.mjs");
      if(!isCurrent())throw Error("Your NBL account changed.");
      await saveStillMedia(new Blob([file],{type}),{name:"still-generated-"+Date.now()+"."+ext});
      status.textContent="Saved in this browser's Still library. Nothing was generated again or published.";
      const a=document.createElement("a");a.href="/still.html#still-local-heading";
      a.target="_blank";a.rel="noopener noreferrer";a.textContent="Open Still library";
      container.append(a);
    }catch(err){
      status.textContent="Could not copy into Still: "+(err?.message||"The output might not allow browser downloads.")+" Use Open / save above, then Import in Still library.";
      button.disabled=false;
    }
  });
}
