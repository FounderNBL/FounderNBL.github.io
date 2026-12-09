import {parsePublicVideo} from "../messenger/social-video-connect.mjs?v=20261209-share-parser";
export function readSharedBeat(search){
 const p=new URLSearchParams(search);
 if(!["share_title","share_text","share_url"].some(k=>p.has(k)))return null;
 const title=(p.get("share_title")||"").slice(0,1500);
 const text=(p.get("share_text")||"").slice(0,12000);
 const url=(p.get("share_url")||"").slice(0,2048);
 const candidates=[url,...text.match(/https:\/\/[^\s<>"']+/g)||[]];
 let fallback="",supported=null;
 for(const candidate of candidates){
  const raw=candidate.replace(/[),.!]+$/,"");
  try{
   const u=new URL(raw);
   if(u.protocol!=="https:"||u.username||u.password||u.port)continue;
   // Validate the original shared URL before URL normalization.
   if(parsePublicVideo(raw)){supported={raw,href:u.href};break;}
   if(!fallback)fallback=raw;
  }catch{}
 }
 const caption=[title,text].filter(Boolean).join("\n").replace(supported?.raw||"\u0000","").trim();
 return {video:supported?.href||"",text:[caption,!supported&&fallback&&!caption.includes(fallback)?fallback:""].filter(Boolean).join("\n").slice(0,1500)};
}
