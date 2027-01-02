import test from "node:test";
import assert from "node:assert/strict";
import {createBankClient} from "../assets/bank/bank-client.mjs";
const id="11111111-1111-4111-8111-111111111111",address={country:"US",state:"NY",postal_code:"11201",city:"Brooklyn",line1:"1 Example"};
test("web submits ordinary tax quote without an extra actor or authority claim",async()=>{
 let req;const c=createBankClient({url:"https://tvypdakofcrlvnwporhh.supabase.co",token:async()=>"synthetic",fetchImpl:async(url,init)=>{req={url,body:JSON.parse(init.body)};return Response.json({ok:true,quoteId:id,replayed:false});}});
 await c.requestResidentTaxQuote(id,address);
 assert.equal(new URL(req.url).searchParams.get("view"),"resident_tax");
 assert.deepEqual(req.body,{quoteId:id,address,confirmServiceAddress:true});
});
