import {test} from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import path from 'node:path';
const root=fs.existsSync('web/pulse')?'web/pulse':'pulse';
const read=p=>fs.readFileSync(path.join(root,p),'utf8');
const html=read('index.html'),js=read('redesign.mjs'),css=read('pulse-social-lanes.css');
const home=fs.existsSync(path.join(root,'home/index.html'))?read('home/index.html'):null;
const code=name=>{const start=js.indexOf('function '+name+'(');assert.ok(start>=0);const end=js.indexOf('\n}',start);assert.ok(end>=0);return js.slice(start,end+2)};
function fixture(){
 const nodes=new Map(),get=id=>{if(!nodes.has(id))nodes.set(id,{hidden:true,scrollTop:0,classList:{toggle(){}},scrollIntoView(){},replaceChildren(...items){this.children=items}});return nodes.get(id)};
 let dispatched=[];
 const env={currentView:'home',FEED_VIEWS:new Set(['home','following','myposts','stories','notifications','friends','messages']),savedFeedScroll:new Map(),window:{scrollY:0,scrollTo(){}},requestAnimationFrame:fn=>fn(),$:get,$$:()=>[],document:{getElementById:get,dispatchEvent:e=>dispatched.push(e.detail.view)},CustomEvent:class{constructor(type,opts){this.type=type;this.detail=opts.detail}},renderWatch(){},show:(el,on)=>{if(el)el.hidden=!on}};
 vm.createContext(env);vm.runInContext(code('switchView'),env);
 return {env,get,dispatched};
}
test('one social lane navigation per served social entry, existing feed and composer',()=>{
 for(const h of [html,home].filter(Boolean)){
  const lane=h.match(/<nav id="pulseSocialLanes"[\s\S]*?<\/nav>/g);
  assert.equal(lane.length,1);
  for(const [view,feed,label] of [['home','foryou','For You'],['following','timeline','Following'],['friends','friends','People']])assert.match(lane[0],new RegExp('data-view="'+view+'" data-feed="'+feed+'"[^>]*>'+label));
  assert.match(lane[0],/data-view="watch"/);assert.match(lane[0],/data-view="live"/);
  assert.match(lane[0],/id="pulseSocialCreate"/);assert.match(lane[0],/data-menu-section="pulseSavedSection"/);
  assert.match(lane[0],/href="\/pulse\/connect\/"/);assert.match(lane[0],/href="\/pulse\/my-pulse\/"/);
  assert.equal((h.match(/id="postForm"/g)||[]).length,1);
  const ids=[...h.matchAll(/\bid="([^"]+)"/g)].map(m=>m[1]); assert.equal(ids.length,new Set(ids).size,"duplicate DOM IDs");
  assert.match(h,/pulse-social-lanes\.css\?v=20261231-social-one/);
  assert.match(h,/redesign\.mjs\?v=20261231-social-one/);
 }
 assert.match(js,/\$\("#pulseSocialCreate"\)\?\.addEventListener\("click", openComposer\)/);
 assert.match(css,/#pulseSocialLanes\[hidden\]\{display:none!important\}/);
 assert.match(css,/min-height:44px/);
});
test('actual view switch restores same feed and isolates video, people, private HQ and legacy messages',()=>{
 const {env,get,dispatched}=fixture();const show=v=>vm.runInContext('switchView('+JSON.stringify(v)+')',env);
 show('home');assert.equal(get('#feedPanel').hidden,false);assert.equal(get('#pulseStories').hidden,false);assert.equal(get('#outsidePulse').hidden,false);
 show('following');assert.equal(get('#feedPanel').hidden,false);assert.equal(get('#pulseStories').hidden,true);assert.equal(get('#outsidePulse').hidden,true);
 show('watch');assert.equal(get('#pulseWatchView').hidden,false);assert.equal(get('#feedPanel').hidden,true);assert.equal(get('#pulseComposerTrigger').hidden,true);assert.equal(get('#pulseStories').hidden,true);
 show('home');assert.equal(get('#feedPanel').hidden,false);assert.equal(get('#pulseWatchView').hidden,true);
 show('friends');assert.equal(get('#friendsPanel').hidden,false);assert.equal(get('#feedPanel').hidden,true);
 show('menu');assert.equal(get('#pulseSocialLanes').hidden,true);
 show('friends');assert.equal(get('#friendsPanel').hidden,false);
 show('mypulse');assert.equal(get('#myPulseView').hidden,false);assert.equal(get('#pulseSocialLanes').hidden,true);
 show('messages');assert.equal(get('#pulseSocialLanes').hidden,true);
 show('live');assert.equal(get('#pulseLiveView').hidden,false);assert.equal(get('#pulseSocialLanes').hidden,false);
 assert.deepEqual(dispatched,['home','following','watch','home','friends','menu','friends','mypulse','messages','live']);
 assert.match(js,/"My Beats": "myposts"/);
});
test('Connect click routes to independent messenger, without internal inbox lifecycle',()=>{
 const start=js.indexOf('document.addEventListener("click", (event) => {');
 const stop=js.indexOf('// The feed can change without a view click',start);
 assert.ok(start>=0&&stop>start);
 let listener,assigns=[],internal=0;
 const e={document:{addEventListener(type,fn){listener=fn}},location:{assign:v=>assigns.push(v)},feedClickFromWatch:false,$:()=>({click(){internal++}}),switchView:()=>{internal++}};
 vm.createContext(e);vm.runInContext(js.slice(start,stop),e);
 listener({target:{closest:q=>q==='[data-view]'?{dataset:{view:'connect'}}:null}});
 assert.deepEqual(assigns,['/pulse/connect/']);assert.equal(internal,0);
 assert.match(html,/id="pulseMessagesTop" data-view="connect"/);
 assert.doesNotMatch(html,/<button id="pulseMessagesTop" data-view="messages"/);
 assert.match(html,/id="pulseUnifiedInboxNav"/); // retained compatibility route, not exposed as a primary nav
});
test('Watch only opens original Beat; external embed preview never clones provider player',()=>{
 let cloned=0,opened=0,scrolled=0,played=0,toast=0;
 const node={tagName:'IFRAME',cloneNode(){cloned++;throw Error('embed should not clone')}};
 const clone={tagName:'VIDEO',removeAttribute:x=>{clone.removed.push(x)},removed:[]};
 const vid={tagName:'VIDEO',cloneNode(){cloned++;return clone}};
 const env={document:{createElement:()=>({})},showPulseToast(){toast++},switchView(v){assert.equal(v,'home');opened++},requestAnimationFrame:fn=>fn()};
 vm.createContext(env);vm.runInContext(code('watchCardMedia')+'\n'+code('watchOpen'),env);
 assert.equal(env.watchCardMedia({querySelector:()=>node}).textContent,'Open video Beat');assert.equal(cloned,0);
 assert.equal(env.watchCardMedia({querySelector:()=>vid}),clone);assert.equal(clone.preload,'none');assert.equal(clone.muted,true);
 assert.ok(clone.removed.includes('autoplay'));assert.ok(clone.removed.includes('id'));
 env.watchOpen({isConnected:false});assert.equal(toast,1);assert.equal(opened,0);
 env.watchOpen({isConnected:true,scrollIntoView(){scrolled++},querySelector:()=>({play(){played++;return Promise.resolve()}})});
 assert.equal(opened,1);assert.equal(scrolled,1);assert.equal(played,1);
});
test('Watch differentiates loading, unavailable, empty and actual video list',()=>{
 const root={loading:false,failed:false,querySelector(sel){if(sel.includes('.hint'))return this.loading;if(sel.includes('.social-feedback'))return this.failed;}};
 const empty={},feature={replaceChildren(...v){this.children=v}},grid={replaceChildren(...v){this.children=v}},title={textContent:'Following'};
 let cards=Array.from({length:8},(_,i)=>i);
 const env={watchView:{},watchFeature:feature,watchGrid:grid,videoCards:()=>cards,$:s=>({'#pulseWatchEmpty':empty,'#feedItems':root,'#feedTitle':title}[s]),buildWatchFeature:v=>v,buildWatchCard:v=>v};
 vm.createContext(env);vm.runInContext(code('renderWatch'),env);
 env.renderWatch();assert.match(empty.textContent,/Loading/);assert.equal(grid.children.length,0);
 title.textContent='For You';cards=[];root.loading=true;env.renderWatch();assert.match(empty.textContent,/Loading/);
 root.loading=false;root.failed=true;env.renderWatch();assert.match(empty.textContent,/could not load/);
 root.failed=false;env.renderWatch();assert.match(empty.textContent,/No video Beats/);
 cards=Array.from({length:8},(_,i)=>i);env.renderWatch();assert.equal(empty.hidden,true);assert.equal(feature.children.length,1);assert.equal(grid.children.length,7);
});
test('no new provider transport, persistence, automatic post, or messaging writes in shared styles',()=>{
 assert.doesNotMatch(css,/@import|url\(|https?:/);
 assert.doesNotMatch(css,/display\s*:\s*none[^}]*#myPulseNovaResident/);
 assert.match(css,/@media\(max-width:350px\)/);
 assert.match(css,/focus-visible/);
 assert.match(css,/--lane-purple:#6d28d9;--lane-ink:#5b21b6;--lane-line:#7c3aed;/); // Pulse purple lane, pinned
 assert.doesNotMatch(css,/#1877f2/i); // never FB blue
 assert.match(css,/button\[aria-pressed="true"\]:not\(:disabled\)\{background:#6d28d9;color:white/);
 assert.match(html,/id="myPulseView"/);
 if(home) assert.match(html,/id="myPulseNovaResident"/);
});
