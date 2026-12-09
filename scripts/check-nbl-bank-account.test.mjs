import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const code=readFileSync(new URL("../account.html",import.meta.url),"utf8");
test("Bank UI uses signed-in read-only routes with stale-session protection",()=>{for(const s of ['bankRead("bank_statement",bankCursor)','bankRead("company")','bankStillCurrent(id,sid,epoch)','Authorization:"Bearer "+t','bankRows.replaceChildren()','bankCompany.hidden=true','li.textContent=','method:"GET"'])assert.ok(code.includes(s),s);assert.ok(!code.includes('bankRows.innerHTML'));});
test("Bank company panel starts hidden and own statement uses existing Bag",()=>{assert.ok(code.includes('id="nblBankCompany" hidden'));assert.ok(code.includes('id="nblBankStatement"'));assert.ok(code.includes('nbl-bag?view=mine'));});

import {runInNewContext} from "node:vm";

function fixture(reply) {
 const els=new Map(),listeners=[];
 const el=(id)=>{
  if(!els.has(id))els.set(id,{hidden:true,open:true,textContent:"",children:[],events:{},addEventListener(k,f){this.events[k]=f;},append(x){this.children.push(x);},replaceChildren(){this.children=[];}});
  return els.get(id);
 };
 const clerk={isSignedIn:true,user:{id:"a"},session:{id:"sa"},addListener(f){listeners.push(f);}};
 const hits=[];
 const fetch=async(url,opts)=>{hits.push([url.search,opts.headers.Authorization]);return await reply(url,opts);};
 const window={addEventListener(){}};
 runInNewContext(code.split('    const bankStatement=')[1].split('    const renderBag=')[0].replace(/^/,"const bankStatement="),{document:{getElementById:el,createElement:()=>({})},window,clerk,URL,fetch,initializedAccountId:"a",token:async()=>clerk.user.id});
 return {el,hits,switch(){clerk.user.id="b";clerk.session.id="sb";listeners.forEach(f=>f());}};
}
const row={kind:"savings_deposit",bucket:"savings",units:5,balanceAfterUnits:10,createdAt:"2026-12-08T14:49:00Z"};
const response=(json)=>({ok:true,json:async()=>json});
test("uses canonical Clerk-owned statement contract and opaque pagination; invalid page can be retried",async()=>{
 let n=0;
 const f=fixture(async()=>response(++n===1?{ok:true,transactions:[row],nextCursor:"aB_x"}:n===2?{ok:true,transactions:[{...row,units:"5"}],nextCursor:null}:{ok:true,transactions:[row],nextCursor:null}));
 await f.el("nblBankLoadStatement").events.click();
 assert.deepEqual(f.hits[0],["?view=bank_statement","Bearer a"]);
 assert.match(f.el("nblBankStatementRows").children[0].textContent,/savings deposit.*5 Beanies.*balance 10/);
 await f.el("nblBankNextStatement").events.click();
 assert.deepEqual(f.hits[1],["?view=bank_statement&cursor=aB_x","Bearer a"]);
 assert.equal(f.el("nblBankStatementRows").children.length,1);
 assert.equal(f.el("nblBankNextStatement").hidden,false);
 await f.el("nblBankNextStatement").events.click();
 assert.equal(f.el("nblBankStatementRows").children.length,2);
 assert.equal(f.el("nblBankNextStatement").hidden,true);
});
test("late response from prior Clerk session displays nothing",async()=>{
 let started,finish;
 const begins=new Promise(r=>{started=r;});
 const pending=new Promise(r=>{finish=r;});
 const f=fixture(async()=>{started();return pending;});
 const loading=f.el("nblBankLoadStatement").events.click();
 await begins;f.switch();
 finish(response({ok:true,transactions:[row],nextCursor:null}));
 await loading;
 assert.equal(f.el("nblBankStatementRows").children.length,0);
 assert.equal(f.el("nblBankNextStatement").hidden,true);
 assert.equal(f.el("nblBankStatementStatus").textContent,"");
});
