// NBL Pulse Home: recent real public Beats from the viewer's existing For You
// feed and their existing own post feed. No reposting, copies or invented posts.
const HELD=new Set(["remove","shadow","shadow_block","shadow_blocked","bounce","ban"]);
export function recentHomeBeats(feeds,{limit=8}={}){
  const unique=new Map();
  for(const feed of feeds||[]){
    for(const item of Array.isArray(feed)?feed:[]){
      const id=String(item?.id||"");
      const created=Date.parse(String(item?.created_at||""));
      if(!id||item?.type!=="post"||item?.visibility!=="public"||
         item?.deleted_at||item?.hidden===true||!Number.isFinite(created)||
         HELD.has(String(item?.moderation?.action||item?.moderation_action||"").toLowerCase()))
        continue;
      const previous=unique.get(id);
      if(!previous||created>Date.parse(previous.created_at))unique.set(id,item);
    }
  }
  const n=Number.isInteger(limit)?Math.max(1,Math.min(limit,20)):8;
  return [...unique.values()].sort((a,b)=>
    Date.parse(b.created_at)-Date.parse(a.created_at)||
    String(a.id).localeCompare(String(b.id))
  ).slice(0,n);
}

// Empty For You ranking uses the viewer's existing Following feed. This is
// deliberately not an all-app activity search or a server-privileged read.
const CLERK_SUBJECT=/^user_[A-Za-z0-9_-]{1,84}$/;
const FOLLOW_STATES=new Set(["accepted","pending","rejected"]);
export const beatAuthor=item=>String(item?.user?.id||item?.user_id||"");
export async function recentFollowingBeats({client,viewer,canSeeAuthor,isCurrent}){
  if(!CLERK_SUBJECT.test(viewer)||!isCurrent())return [];
  const result=await client.getOrCreateFeed({feed_group_id:"timeline",feed_id:viewer,watch:false,limit:16});
  if(!isCurrent()||!Array.isArray(result?.activities))return [];
  const candidates=recentHomeBeats([result.activities],{limit:16});
  const authors=[...new Set(candidates.map(beatAuthor))].filter(id=>id!==viewer&&CLERK_SUBJECT.test(id));
  // Use the existing NBL profile visibility check. It fails closed for
  // blocks in either direction, protected profiles, and unavailable data.
  const available=new Set([viewer]);
  // A fallback is opportunistic: cap concurrent lookups and never retain
  // these eligibility decisions in the feed cache.
  for(let i=0;i<authors.length&&isCurrent();i+=4){
    await Promise.all(authors.slice(i,i+4).map(async id=>{
      try{if(await canSeeAuthor(id)===true)available.add(id);}catch{}
    }));
  }
  return isCurrent()?candidates.filter(item=>available.has(beatAuthor(item))).slice(0,8):[];
}
export function followPair(viewer,target){
  if(!CLERK_SUBJECT.test(viewer)||!CLERK_SUBJECT.test(target)||viewer===target)
    throw new Error("Invalid NBL follow.");
  return {source:"timeline:"+viewer,target:"user:"+target};
}
export async function readFollowState(client,pair){
  const response=await client.queryFollows({filter:{source_feed:pair.source,target_feed:pair.target},limit:1});
  if(!Array.isArray(response?.follows))throw new Error("Follow state unavailable.");
  const row=response.follows[0];
  if(!row)return "none";
  if(row.source_feed?.feed!==pair.source||row.target_feed?.feed!==pair.target||!FOLLOW_STATES.has(row.status))
    throw new Error("Follow state unavailable.");
  return row.status;
}
export async function writeFollowState(client,pair,previous){
  const remove=previous==="accepted"||previous==="pending";
  if(remove)await client.getOrCreateUnfollows({follows:[pair]});
  else if(previous==="none")await client.getOrCreateFollows({follows:[{...pair,activity_copy_limit:0}]});
  else throw new Error("Follow request was declined.");
  const status=await readFollowState(client,pair);
  if((remove&&status!=="none")||(!remove&&status!=="accepted"&&status!=="pending"))
    throw new Error("Follow change not confirmed.");
  return status;
}
