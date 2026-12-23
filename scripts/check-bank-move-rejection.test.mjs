import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {createBankClient} from "../assets/bank/bank-client.mjs";
const source=readFileSync(new URL("../assets/bank/bank-ui.mjs",import.meta.url),"utf8");
const id="9162ca37-d77c-476a-a61b-50a84685e38d", receipt="70869f70-383d-46b7-b634-4cb9f8501845";
const prompt={id,kind:"deposit",units:5,expiresAt:new Date(Date.now()+60000).toISOString()};
const client=fetchImpl=>createBankClient({url:"https://tvypdakofcrlvnwporhh.supabase.co",token:async()=>"fixture",fetchImpl});
const reject=(code,status)=>async()=>Response.json({code},{status});
test("trusted terminal confirm rejection is explicit only at its real status",async()=>{
  for(const [code,status] of [["INSUFFICIENT_BEANIES",409],["RECIPIENT_UNAVAILABLE",409],["CONFIRMATION_EXPIRED",409],["MOVES_DISABLED",403]]){
    await assert.rejects(client(reject(code,status)).confirm(id),e=>e.definitiveMoveRejection===true);
    await assert.rejects(client(reject(code,503)).confirm(id),e=>e.definitiveMoveRejection!==true);
    await assert.rejects(client(reject(code,status)).prepare({kind:"deposit",units:5,requestId:id}),e=>e.definitiveMoveRejection!==true);
  }
  await assert.rejects(client(async()=>{throw Error("network unavailable")}).confirm(id),e=>e.definitiveMoveRejection!==true);
  await assert.rejects(client(async()=>Response.json({code:"BANK_UNAVAILABLE"},{status:503})).confirm(id),e=>e.definitiveMoveRejection!==true);
});
const marker='el("bank-confirm").addEventListener("click",async()=>{';
const start=source.indexOf(marker), end=source.indexOf("\n});\nfunction sync",start);
assert.ok(start>=0&&end>start);
const register=source.slice(start,end+4);
async function run({firstAmbiguous=false,fetchImpl}){
  const prepared={...prompt,ambiguous:firstAmbiguous};let loads=0;
  const elements=new Map();
  const scope={ab:new AbortController()},live=s=>s===scope,api=()=>client(fetchImpl),load=async()=>{loads++};
  // Execute the exact registered handler in its own closure so lexical state is real.
  const h=new Function("scope","live","elements","api","load","initial","source",`
   let prepared=initial,busy=false,lastLocked=null,status="",listener,reset=0;
   function el(k){if(!elements.has(k))elements.set(k,{hidden:false,disabled:false,textContent:"",addEventListener(_event,fn){listener=fn}});return elements.get(k)}
   const resetConfirm=()=>{prepared=null;reset++},say=(_id,text)=>status=text,setFormLocked=v=>lastLocked=v;
   ${register}
   return {go:()=>listener(),read:()=>({prepared,busy,lastLocked,status,reset,confirmText:el("bank-confirm").textContent})};
  `)(scope,live,elements,api,load,prepared,register);
  await h.go();return {...h.read(),loads};
}
test("first definite decline unlocks the move instead of trapping the customer",async()=>{
 const r=await run({fetchImpl:reject("INSUFFICIENT_BEANIES",409)});
 assert.equal(r.reset,1);assert.equal(r.prepared,null);assert.equal(r.lastLocked,false);
 assert.match(r.status,/Not enough eligible/);
});
test("ambiguous network outcome preserves same confirmation and remains locked",async()=>{
 const r=await run({fetchImpl:async()=>{throw Error("ambiguous timeout")}});
 assert.equal(r.reset,0);assert.equal(r.prepared.id,id);assert.equal(r.prepared.ambiguous,true);assert.equal(r.lastLocked,true);
});
test("prior ambiguity cannot be erased by a subsequent deny",async()=>{
 const r=await run({firstAmbiguous:true,fetchImpl:reject("FORBIDDEN",403)});
 assert.equal(r.prepared.id,id);assert.equal(r.prepared.ambiguous,true);assert.equal(r.lastLocked,true);
});
test("verified receipt clears ambiguity and refreshes",async()=>{
 const r=await run({firstAmbiguous:true,fetchImpl:async()=>Response.json({ok:true,receipt:{reference:receipt,kind:"deposit",units:5}})});
 assert.equal(r.reset,1);assert.equal(r.loads,1);assert.equal(r.prepared,null);assert.equal(r.lastLocked,false);
});
