import test from 'node:test';
import assert from 'node:assert/strict';
import {createStoredKidzClient,validCheckpoint,decodeProgress,practiceKey,resumePractice,resumeStory,getPractice,getExplorerStories,getStoryPage,mountStoredKidzLearning} from '../kidz-saved-learning.mjs';
const origin='https://newbeansland.org';
function fixture(){
 class Node {
  constructor(tag){this.tag=tag;this.children=[];this.textContent='';}
  append(...n){this.children.push(...n);}
  replaceChildren(...n){this.children=[...n];}
  setAttribute(){}
 }
 const listeners={};
 const root=new Node('root'),doc={createElement:t=>new Node(t),addEventListener:(n,f)=>{listeners[n]=f;}},win={addEventListener:(n,f)=>{listeners[n]=f;}};
 const flatten=(node)=>[node,...node.children.flatMap(flatten)];
 const find=(text)=>flatten(root).find(n=>n.textContent===text);
 return {root,doc,win,listeners,find,flatten:()=>flatten(root),location:{origin,pathname:'/kidz-saved.html'}};
}
const row=(activityKey,progress)=>({activityKey,progress,updatedAt:'2026-12-30T16:00:00Z'});
test('canonical 42 practices and 15 story pages; only existing ledger keys',()=>{
 for(const g of ['K','1','2'])for(let d=1;d<=14;d++){
  assert.ok(validCheckpoint(practiceKey(g,d),{complete:true}));assert.equal(getPractice(g,d).titles.length,2);assert.equal(getPractice(g,d).tasks.length,2);
 }
 assert.equal(getPractice('K',1).titles[0],'Name letters in your name');assert.equal(getStoryPage(1),'The night is dark and quiet.');assert.equal(getStoryPage(15),'You never really left at all.');assert.equal(getStoryPage(16),null);
 assert.deepEqual(getExplorerStories().map(x=>x.title),['Ducks at the park','Pigeons on the plaza','The city bird count']);assert.equal(practiceKey('3',1),null);assert.equal(practiceKey('K',15),null);
 for(const [k,p] of [['child.name',{complete:true}],['letters.a',{name:'abc'}],['story.morning-moon',{page:65}],['letters.a',{complete:true,completed:true}],['letters.a',{message:'x'}]])assert.equal(validCheckpoint(k,p),false);
});
test('strict decode and bounded resume',()=>{
 const m=decodeProgress([row('practice.k.day.01',{complete:true}),row('story.morning-moon',{page:8})]);
 assert.equal(resumePractice(m,'K'),2);assert.equal(resumeStory(m),8);assert.equal(resumeStory(decodeProgress([row('story.morning-moon',{page:64})])),1);
 assert.throws(()=>decodeProgress([row('letters.a',{complete:true}),row('letters.a',{complete:true})]));
 assert.throws(()=>decodeProgress([row('letters.a',{privateText:'name'})]));
});
test('client reuses same cookie endpoint; never sends IDs, tokens, text, ads or AI',async()=>{
 const reqs=[];const fetcher=async(url,init)=>{
  reqs.push({url,init});const body=JSON.parse(init.body);
  return Response.json(url.endsWith('read-progress')?{ok:true,storageOnly:true,aiEnabled:false,progress:[]}:{ok:true,storageOnly:true,aiEnabled:false,activityKey:body.activityKey});
 };
 assert.equal(createStoredKidzClient({origin:'https://other.invalid',fetcher}),null);
 const c=createStoredKidzClient({origin,fetcher});
 await c.readProgress();await c.saveProgress('story.morning-moon',{page:5});
 assert.throws(()=>c.saveProgress('story.morning-moon',{text:'abc'}));assert.equal(reqs.length,2);
 assert.deepEqual(JSON.parse(reqs[1].init.body),{activityKey:'story.morning-moon',progress:{page:5}});
 for(const {url,init} of reqs){assert.ok(url.startsWith(origin+'/functions/v1/nbl-account/family/live-storage/'));assert.equal(init.credentials,'same-origin');assert.equal(init.redirect,'error');assert.equal(init.cache,'no-store');assert.deepEqual(init.headers,{'content-type':'application/json'});}
 const wrong=createStoredKidzClient({origin,fetcher:async()=>Response.json({ok:true,storageOnly:true,aiEnabled:false,activityKey:'letters.b'})});
 await assert.rejects(wrong.saveProgress('letters.a',{complete:true}));
});
test('two device fixtures resume same server ledger; explicit save only',async()=>{
 const map=new Map();let writes=0;
 const mock={readProgress:async()=>({ok:true,progress:[...map].map(([k,p])=>row(k,p))}),saveProgress:async(k,p)=>{writes++;map.set(k,p);return {ok:true,activityKey:k};}};
 const a=fixture(),b=fixture();
 assert.equal(mountStoredKidzLearning({...a,client:mock,approvedChildSurface:true}),true);
 assert.equal(a.find('Mark this practice complete'),undefined);
 await a.find('Load my progress').onclick();assert.equal(writes,0);
 await a.find('Mark this practice complete').onclick();assert.equal(writes,1);
 a.find('Next page').onclick();a.find('Next page').onclick();assert.equal(writes,1);
 await a.find('Save this reading spot').onclick();assert.equal(writes,2);
 assert.equal(mountStoredKidzLearning({...b,client:mock,approvedChildSurface:true}),true);
 await b.find('Load my progress').onclick();assert.equal(writes,2);
 assert.ok(b.find('Listen for first sounds'));assert.ok(b.find('Page 3 of 15'));
 await b.find('Mark this practice complete').onclick();
 assert.equal(writes,3);assert.ok(map.has('practice.k.day.02'));
 b.listeners.pagehide();assert.equal(b.find('Mark this practice complete'),undefined);
});
test('closed or revoked session fails closed and stops writes',async()=>{
 const a=fixture();let writes=0;
 const mock={readProgress:async()=>({ok:true,progress:[]}),saveProgress:async()=>{writes++;throw Error('revoked');}};
 assert.equal(mountStoredKidzLearning({...a,client:mock,approvedChildSurface:false}),false);
 assert.equal(mountStoredKidzLearning({...a,client:mock,approvedChildSurface:true}),true);
 await a.find('Load my progress').onclick();
 await a.find('Mark this practice complete').onclick();
 assert.equal(writes,1);assert.equal(a.find('Mark this practice complete'),undefined);
});
test('returning from hidden or async late reply clears protected progress',async()=>{
 const a=fixture();let resolve;
 const mock={readProgress:()=>new Promise(r=>resolve=r),saveProgress:async()=>{throw Error('unexpected');}};
 mountStoredKidzLearning({...a,client:mock,approvedChildSurface:true});
 const pending=a.find('Load my progress').onclick();a.listeners.pagehide();
 resolve({ok:true,progress:[row('letters.a',{complete:true})]});await pending;
 assert.equal(a.find('A ✓'),undefined);
});
