// NBL Music 10-5-5: shared, provider-free music behavior. Keep this file byte-identical on web and native.
export const RELEASE_FIELDS=Object.freeze([
 ["Song","title"],["Artist","artist"],["Album / catalog","album"],["Songwriter / composer","songwriter"],
 ["Beat & music producer","producer"],["Record label","label"],["Master / copyright holder","rightsHolder"],
 ["Publisher","publisher"],["Release date","releaseDate"]
]);
export function releaseFacts(track){
 return RELEASE_FIELDS.map(([name,key])=>[name,typeof track?.[key]==="string"&&track[key].trim()?track[key]:"Not listed"]);
}
export const musicTime=seconds=>{const n=Number(seconds);const t=Number.isFinite(n)?Math.max(0,Math.floor(n)):0;return Math.floor(t/60)+":"+String(t%60).padStart(2,"0");};
export function musicMatches(track,query){
 const q=String(query||"").trim().toLocaleLowerCase();
 return !q||[track?.title,track?.artist,track?.album].some(s=>String(s||"").toLocaleLowerCase().includes(q));
}
export function queueForSelection(ids,currentId,shuffle=false,random=Math.random){
 const list=[...new Set((Array.isArray(ids)?ids:[]).filter(id=>typeof id==="string"&&id))];
 if(typeof currentId==="string"&&currentId&&!list.includes(currentId))list.unshift(currentId);
 if(!shuffle||!currentId)return list;
 const rest=list.filter(id=>id!==currentId);
 for(let i=rest.length-1;i>0;i--){const n=Number(random());const j=Math.max(0,Math.min(i,Number.isFinite(n)?Math.floor(n*(i+1)):0));[rest[i],rest[j]]=[rest[j],rest[i]];}
 return [currentId,...rest];
}
export function stepMusicQueue(ids,currentId,{repeat="off",back=false,auto=false}={}){
 const list=[...new Set(Array.isArray(ids)?ids:[])];const i=list.indexOf(currentId);
 if(i<0||!list.length)return null;
 if(auto&&repeat==="one")return currentId;
 const next=i+(back?-1:1);
 if(next>=0&&next<list.length)return list[next];
 return repeat==="all"?list[back?list.length-1:0]:null;
}
export function nextRepeat(value){return value==="off"?"all":value==="all"?"one":"off";}
export function normalizeWebLists(value,validIds){
 const valid=new Set(validIds),seen=new Set(),out=[];
 for(const item of Array.isArray(value)?value:[]){
  if(!item||typeof item.id!=="string"||!/^[-a-z0-9]{3,80}$/.test(item.id)||seen.has(item.id)||typeof item.name!=="string"||!item.name.trim())continue;
  seen.add(item.id);out.push({id:item.id,name:item.name.trim().slice(0,80),trackIds:[...new Set((Array.isArray(item.trackIds)?item.trackIds:[]).filter(x=>valid.has(x)))]});
  if(out.length===199)break;
 }
 if(!seen.has("favorites"))out.unshift({id:"favorites",name:"Favorites",trackIds:[]});
 return out;
}
