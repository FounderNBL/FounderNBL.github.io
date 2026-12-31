import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { parseMuseApprovalTarget, filterApprovalDrafts, mountMyPulseDrafts } from "../pulse/my-pulse-beans.mjs";
const id="11111111-1111-4111-8111-111111111111", rev="a".repeat(64);
const query="?runtime=1&view=mypulse&approve="+id+"&revision="+rev;
const exact={id,muse_request_id:id,muse_revision:rev,destination:"pulse",title:"Exact target",body:"Exact private preview",kind:"beat",status:"pending_approval"};
const unrelated={...exact,id:"22222222-2222-4222-8222-222222222222",title:"Other draft"};
const older={...exact,muse_revision:"b".repeat(64)};
test("an exact link selects only the intended managed Pulse revision",()=>{
  assert.deepEqual(filterApprovalDrafts([unrelated,older,exact],parseMuseApprovalTarget(query)),[exact]);
  assert.deepEqual(filterApprovalDrafts([unrelated,older],parseMuseApprovalTarget(query)),[]);
  assert.deepEqual(filterApprovalDrafts([exact,{...exact,kind:"reply"}],null),[exact]);
});
test("missing, repeated, malformed, non-managed and wrong-destination targets fail closed",()=>{
  for(const search of ["?approve="+id, query+"&approve="+id, "?approve=no&revision="+rev, "?approve="+id+"&revision=no"]){
    assert.equal(parseMuseApprovalTarget(search).valid,false);
    assert.deepEqual(filterApprovalDrafts([exact],parseMuseApprovalTarget(search)),[]);
  }
  assert.deepEqual(filterApprovalDrafts([{...exact,muse_request_id:null},{...exact,destination:"facebook"}],parseMuseApprovalTarget(query)),[]);
  assert.equal(parseMuseApprovalTarget("?runtime=1&view=mypulse"),null);
});
test("entry selects Create on approval, normal Home otherwise; exact cache pins and private redirect contract",()=>{
  const source=readFileSync(new URL("../pulse/my-pulse.mjs",import.meta.url),"utf8");
  const html=readFileSync(new URL("../pulse/index.html",import.meta.url),"utf8");
  assert.match(source,/parseMuseApprovalTarget\(location\.search\)/);
  assert.match(source,/selectWorkspace\(approval \|\| workspace === "create" \? "create" : "home"\)/);
  assert.match(source,/my-pulse-beans\.mjs\?v=20261230-exact-review-v2/);
  assert.match(html,/my-pulse\.mjs\?v=20261230-exact-review-v2/);
  assert.match(html,/data-my-pulse-panel="create"[^>]*hidden[\s\S]*?id="myPulseDrafts"/);
});
test("signed link renders exact preview first and records Yes only after explicit tap",async()=>{
  const saved=Object.fromEntries(["window","document","location","fetch","requestAnimationFrame"].map(k=>[k,globalThis[k]]));
  class Element {
    constructor(tag){this.tag=tag;this.children=[];this.style={};this.dataset={};this.className="";this.textContent="";this.disabled=false;this.isConnected=true;}
    append(...children){for(const child of children){child.parent=this;this.children.push(child);}}
    insertBefore(child,before){child.parent=this;const i=this.children.indexOf(before);if(i<0)this.children.push(child);else this.children.splice(i,0,child);}
    get firstChild(){return this.children[0];}
    remove(){if(this.parent)this.parent.children=this.parent.children.filter(x=>x!==this);}
    find(match){for(const c of this.children){if(match(c))return c; const n=c.find(match);if(n)return n;}return null;}
    querySelector(q){return this.find(x=>q.startsWith(".")?x.className.split(" ").includes(q.slice(1)):x.id===q.slice(1));}
    addEventListener(event,fn){if(event==="click")this.onClick=fn;}
    click(){if(!this.disabled)return this.onClick?.();}
    scrollIntoView(){this.scrolled=true;} setAttribute(){}
  }
  const root=new Element("div"), status=new Element("p");
  const form=new Element("form");form.id="myPulseDraftForm";root.append(form);
  const calls=[];
  let authChanged; globalThis.window={Clerk:{isSignedIn:true,user:{id:"user_owner"},session:{getToken:async()=> "fixture"},addListener(fn){authChanged=fn;return ()=>{};}}};
  globalThis.document={createElement:tag=>new Element(tag),querySelector:q=>q==="#myPulseDraftsStatus"?status:null};
  globalThis.location={search:query};globalThis.requestAnimationFrame=fn=>queueMicrotask(fn);
  globalThis.fetch=async(_url,opts)=>{
    const body=JSON.parse(opts.body);calls.push(body);
    return {ok:true,status:200,json:async()=>body.action==="drafts_list"?{ok:true,drafts:[unrelated,exact],can_manage_muse:false}:{ok:true}};
  };
  try{
    const panel=mountMyPulseDrafts({root});
    await panel.refresh();
    assert.equal(form.hidden,true);
    assert.equal(root.children[0].className,"my-pulse-draft-list");
    assert.ok(root.find(x=>x.textContent==="Exact private preview"));
    assert.equal(root.find(x=>x.textContent==="Other draft"),null);
    assert.deepEqual(calls.map(c=>c.action),["drafts_list"]);
    root.find(x=>x.tag==="button"&&x.textContent==="Yes, post it").click();
    await new Promise(setImmediate);
    const decisions=calls.filter(c=>c.action==="muse_chat_approval_decide");
    assert.deepEqual(decisions,[{action:"muse_chat_approval_decide",draft_id:id,revision:rev,decision:"yes",statement:"Yes, post it"}]);
    assert.ok(!calls.some(c=>c.action==="muse_publish_now"));
    const oldButton=root.find(x=>x.textContent==="Yes, post it");
    globalThis.window.Clerk.user={id:"user_other"};authChanged();
    assert.equal(root.find(x=>x.textContent==="Exact private preview"),null);
    oldButton.click();await new Promise(setImmediate);
    assert.equal(calls.filter(c=>c.action==="muse_chat_approval_decide").length,1);
    globalThis.window.Clerk.user={id:"user_owner"};
    globalThis.location={search:"?approve=wrong"};
    const invalidRoot=new Element("div"), invalid=mountMyPulseDrafts({root:invalidRoot});
    await invalid.refresh();
    assert.equal(invalidRoot.find(x=>x.textContent==="Yes, post it"),null);
    assert.match(invalidRoot.find(x=>x.className==="my-pulse-empty").textContent,/invalid/);
    globalThis.location={search:query};
    globalThis.fetch=async()=>({ok:true,status:200,json:async()=>({ok:true,drafts:[unrelated]})});
    const missingRoot=new Element("div");await mountMyPulseDrafts({root:missingRoot}).refresh();
    assert.equal(missingRoot.find(x=>x.textContent==="Yes, post it"),null);
    assert.match(missingRoot.find(x=>x.className==="my-pulse-empty").textContent,/not available/);
  }finally{for(const [k,v] of Object.entries(saved))if(v===undefined)delete globalThis[k];else globalThis[k]=v;}
});
