import {parsePublicVideo} from "../messenger/social-video-connect.mjs";
export function readSharedBeat(search){
 const p=new URLSearchParams(search);
 if(!["share_title","share_text","share_url"].some(k=>p.has(k)))return null;
 const title=(p.get("share_title")||"").slice(0,1500);
 const text=(p.get("share_text")||"").slice(0,12000);
 const url=(p.get("share_url")||"").slice(0,2048);
 const candidates=[url,...text.match(/https:\/\/[^\s<>"']+/g)||[]];
 let link="";
 for(const candidate of candidates){try{const u=new URL(candidate.replace(/[),.!]+$/,""));if(u.protocol==="https:"&&!u.username&&!u.password&&!u.port){link=u.href; if(parsePublicVideo(link))break;}}catch{}}
 const supported=Boolean(parsePublicVideo(link));
 const caption=[title,text].filter(Boolean).join("\n").replace(supported?link:"\u0000","").trim();
 return {video:supported?link:"",text:[caption,!supported&&link&&!caption.includes(link)?link:""].filter(Boolean).join("\n").slice(0,1500)};
}
