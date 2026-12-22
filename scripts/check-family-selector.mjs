import assert from "node:assert";
import {selectorEnabled,validChildUsername,createChildPayload,nextMode,selectorView,selectorApiReady,familyFetch,mountFamilySelector,FAMILY_API_PATHS} from "../family-selector.mjs";
const local="http://localhost:8765",api="http://127.0.0.1:54321/functions/v1/nbl-account";
const production="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-account";
assert.equal(selectorEnabled("?family_selector=dev",local),true);
assert.equal(selectorEnabled("",local),false);
for(const origin of ["https://newbeansland.org","https://nova-family-selector-dev-20261219-foundernbl-github-io.foundernewbeansland.workers.dev","http://localhost.evil.test","https://localhost:8765","http://user@localhost:8765"]){
  assert.equal(selectorEnabled("?family_selector=dev",origin),false);
}
assert.equal(selectorApiReady(api,local,true),true);
for(const bad of [production,"http://localhost:54321/functions/v1/nbl-account?x=1","http://localhost:54321/functions/v1/nbl-account#x","http://localhost.evil.test/functions/v1/nbl-account","http://localhost:54321/functions/v1/nbl-account/","http://user@localhost:54321/functions/v1/nbl-account"]){
  assert.equal(selectorApiReady(bad,local,true),false);
}
assert.equal(selectorApiReady(api,local,false),false);
assert.equal(selectorApiReady(api,"https://newbeansland.org",true),false);
assert.equal(validChildUsername("kid_one"),true);
assert.equal(validChildUsername("kid@example.com"),false);
// Server parity (Beans #642 handle /^[a-z][a-z0-9_]{2,23}$/)
assert.equal(validChildUsername("Kid_one"),false);
assert.equal(validChildUsername("kid-one"),false);
assert.equal(validChildUsername("1kid"),false);
assert.equal(validChildUsername("_kid"),false);
assert.equal(validChildUsername("ab"),false);
assert.equal(validChildUsername("a".repeat(24)),true);
assert.equal(validChildUsername("a".repeat(25)),false);
assert.throws(()=>createChildPayload("Kid-One",true),/lowercase/);
assert.deepEqual(createChildPayload("kid_one",true),{username:"kid_one",consent:true});
assert.throws(()=>createChildPayload("kid_one",false),/consent/);
assert.equal(nextMode("adult","enter_child"),"child");
assert.throws(()=>nextMode("child","return_adult"),/Reauthentication/);
assert.equal(nextMode("child","return_adult_reauthenticated"),"adult");
assert.ok(Object.values(FAMILY_API_PATHS).every(p=>p.startsWith("/family/")));
// Counsel #151: chooser open / failed exchange stays adult; success alone flips mode
assert.deepEqual(selectorView("adult",true),{adultPressed:true,childPressed:false,childPanelHidden:false,returnAdultHidden:true});
assert.deepEqual(selectorView("adult",false),{adultPressed:true,childPressed:false,childPanelHidden:true,returnAdultHidden:true});
assert.deepEqual(selectorView("child",true),{adultPressed:false,childPressed:true,childPanelHidden:false,returnAdultHidden:false});
// Integrated host contract (Beans #642 family-host.mjs): exact routes the
// selector calls, and no pay/checkout action in the selector — public
// billing stays closed, test checkout-ref binding is server-side only.
assert.deepEqual(FAMILY_API_PATHS,{
  profiles:"/family/profiles",createChild:"/family/children",
  childSession:"/family/session/child",adultSession:"/family/session/adult"});
import {readFileSync} from "node:fs";
const src=readFileSync(new URL("../family-selector.mjs",import.meta.url),"utf8");
assert.ok(!/checkout|stripe|price_|\$4\.99|\$9\.99|\$19\.99/i.test(src),
  "selector must not carry a pay action or price binding");

// Regression: rejected destination never obtains a token or initiates a request.
let tokenReads=0,calls=0;
const tok=async()=>{tokenReads++;return "fixture-only";};
const response=(body,ok=true)=>({ok,json:async()=>body});
const ctx={origin:local,syntheticFixture:true};
const never=async()=>{calls++;throw new Error("unexpected network");};
await assert.rejects(familyFetch(never,production,tok,FAMILY_API_PATHS.profiles,{},ctx),/paired synthetic/);
await assert.rejects(familyFetch(never,api,tok,"/family/unknown",{},ctx),/paired synthetic/);
assert.equal(tokenReads,0);assert.equal(calls,0);
assert.equal(await familyFetch(async(url,options)=>{
  assert.equal(url,api+FAMILY_API_PATHS.profiles);
  assert.equal(options.redirect,"error");
  assert.equal(options.credentials,"omit");
  return response({ok:true,profiles:[]});
},api,tok,FAMILY_API_PATHS.profiles,{},ctx).then(x=>x.ok),true);
await assert.rejects(familyFetch(async()=>response({ok:false}),api,tok,FAMILY_API_PATHS.profiles,{},ctx),/not confirm/);
await assert.rejects(familyFetch(async()=>response({ok:true},false),api,tok,FAMILY_API_PATHS.profiles,{},ctx),/not confirm/);

// Actual event handlers with a deterministic minimal DOM (no browser/network).
function element(){
  return {hidden:false,disabled:false,attributes:{},children:[],_text:"",
    setAttribute(k,v){this.attributes[k]=v;},
    set textContent(v){this._text=v;this.children=[];},get textContent(){return this._text;},
    appendChild(x){this.children.push(x);}};
}
const oldDocument=globalThis.document;
globalThis.document={createElement:()=>element()};
function fixture({install,reauth}={}){
  const roles=Object.fromEntries(["status","adult","child","childPanel","createForm","profiles","returnAdult"].map(x=>[x,element()]));
  const root={innerHTML:"",querySelector(s){return roles[s.match(/data-role="([^"]+)"/)[1]];}};
  let childResponse={ok:true,mode:"child",profile:{id:"fixture-child",username:"kid_one",kind:"child"},
    meter:{householdId:"fixture-house",profileId:"fixture-child",assistant:"beans_kids"},
    sessionExpiresAt:Date.now()+60000};
  const requests=[];
  const fetchImpl=async(url,options)=>{
    requests.push([url,options]);
    if(url.endsWith(FAMILY_API_PATHS.profiles))return response({ok:true,profiles:[{id:"fixture-child",username:"kid_one",kind:"child"}]});
    if(url.endsWith(FAMILY_API_PATHS.childSession))return response(childResponse);
    if(url.endsWith(FAMILY_API_PATHS.adultSession))return response({ok:true,mode:"adult"});
    throw new Error("unexpected fixture request");
  };
  const instance=mountFamilySelector({root,fetchImpl,apiBase:api,token:tok,origin:local,syntheticFixture:true,
    installChildSession:install,reauthenticate:reauth});
  return {roles,root,instance,requests,setChildResponse(v){childResponse={...childResponse,...v};}};
}
try{
  assert.equal(mountFamilySelector({root:{},apiBase:production,token:tok,origin:local,syntheticFixture:true}),null);
  const missing=fixture();
  await missing.roles.child.onclick();
  const disabled=missing.roles.profiles.children[0];
  assert.equal(disabled.disabled,true);
  await disabled.onclick();
  assert.equal(missing.requests.length,1);assert.equal(missing.instance.getMode(),"adult");

  let installs=0,installed=false,reauthenticated=false;
  const f=fixture({install:async()=>{installs++;return installed;},reauth:async()=>reauthenticated});
  await f.roles.child.onclick();
  const choose=f.roles.profiles.children[0];
  // Current #642 metadata-only response cannot enable child mode.
  await choose.onclick();assert.equal(installs,0);assert.equal(f.instance.getMode(),"adult");
  // A credential paired to the wrong meter must also fail before installing.
  f.setChildResponse({sessionToken:"a".repeat(64),meter:{profileId:"other",householdId:"fixture-house",assistant:"beans_kids"}});
  await choose.onclick();assert.equal(installs,0);assert.equal(f.instance.getMode(),"adult");
  f.setChildResponse({meter:{profileId:"fixture-child",householdId:"fixture-house",assistant:"beans_kids"}});
  // Even a validated shape requires affirmative installation from the bridge.
  await choose.onclick();assert.equal(installs,1);assert.equal(f.instance.getMode(),"adult");
  installed=true;await choose.onclick();assert.equal(installs,2);assert.equal(f.instance.getMode(),"child");
  assert.equal(f.roles.createForm.hidden,true);assert.equal(f.roles.profiles.children.length,0);
  const before=f.requests.length;
  await f.roles.returnAdult.onclick();
  assert.equal(f.requests.length,before);assert.equal(f.instance.getMode(),"child");
  reauthenticated=true;await f.roles.returnAdult.onclick();
  assert.equal(f.instance.getMode(),"adult");assert.equal(f.roles.createForm.hidden,false);
}finally{globalThis.document=oldDocument;}
const html=readFileSync(new URL("../account.html",import.meta.url),"utf8");
const lane=html.slice(html.lastIndexOf('<script type="module">'));
assert.match(lane,/location\.protocol==="http:"/);
assert.match(lane,/selectorApiReady\(bridge\.api,location\.origin,bridge\.syntheticFixture\)/);
assert.ok(lane.indexOf("selectorApiReady(bridge.api")<lane.indexOf("()=>bridge.getToken()"));
assert.doesNotMatch(lane,/location\.assign|accounts\.newbeansland\.org/);
console.log("family-selector checks PASS — local-only guard, metadata-only denial, synthetic session/meter and fresh reauth event handlers");
