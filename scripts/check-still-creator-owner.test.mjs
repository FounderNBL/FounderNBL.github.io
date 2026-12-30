import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import vm from 'node:vm';
const source=readFileSync(new URL('../studio/creator.js',import.meta.url),'utf8');
test('late wallet from previous account cannot overwrite current account or unlock controls',async()=>{
 const nodes=new Map(), listeners=[]; const get=id=>{if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',hidden:false,disabled:false,replaceChildren(){},append(){},addEventListener(n,f){this[n]=f;}});return nodes.get(id)};
 let resolveA, walletCalls=[];
 const clerk={isSignedIn:true,user:{id:'user_A'},addListener(fn){listeners.push(fn);}};
 const bridge={getClerk:async()=>clerk,getToken:async()=>clerk.user.id};
 const fetch=async(_url,opts)=>{
  const {action}=JSON.parse(opts.body); if(action==='models')return new Response(JSON.stringify({ok:true,models:[]}));
  if(action==='wallet'){const id=opts.headers.Authorization;walletCalls.push(id);
   if(id==='Bearer user_A')return new Promise(r=>resolveA=()=>r(new Response(JSON.stringify({ok:true,wallet:{balanceCredits:999},founder:true}))));
   return new Response(JSON.stringify({ok:true,wallet:{balanceCredits:7},founder:false}));
  }throw Error('Unexpected '+action);
 };
 vm.runInNewContext(source,{window:{NBLAccountBridge:bridge,clearTimeout(){},setTimeout(){}},document:{getElementById:get,querySelector:()=>null},location:{href:'https://newbeansland.org/studio/creator.html'},fetch,Response,Option:function(){},URL,crypto});
 for(let i=0;i<100&&!resolveA;i++)await new Promise(r=>setTimeout(r,1));assert.ok(resolveA);
 clerk.user={id:'user_B'};listeners[0]();
 for(let i=0;i<100&&get('balance').textContent!=='7';i++)await new Promise(r=>setTimeout(r,1));
 assert.equal(get('balance').textContent,'7');resolveA();await new Promise(r=>setTimeout(r,10));
 assert.equal(get('balance').textContent,'7');assert.equal(get('walletTitle').textContent,'Your Studio Credits');assert.deepEqual(walletCalls,['Bearer user_A','Bearer user_B']);
});

test('uncertain checkout stops another click for the same owner',async()=>{
 const nodes=new Map();const get=id=>{if(!nodes.has(id))nodes.set(id,{value:'',textContent:'',hidden:false,disabled:false,replaceChildren(){},append(){},addEventListener(n,f){this[n]=f;}});return nodes.get(id)};
 const clerk={isSignedIn:true,user:{id:'user_A'},addListener(){}};
 const bridge={getClerk:async()=>clerk,getToken:async()=>clerk.user.id};
 let checkout=0;
 const fetch=async(_url,opts)=>{
  const {action}=JSON.parse(opts.body);if(action==='models')return new Response(JSON.stringify({ok:true,models:[]}));
  if(action==='wallet')return new Response(JSON.stringify({ok:true,wallet:{balanceCredits:0},founder:false}));
  if(action==='checkout'){checkout++;return new Response(JSON.stringify({ok:false,code:'STUDIOS_CHECKOUT_UNCONFIRMED'}),{status:503});}
  throw Error('Unexpected '+action);
 };
 vm.runInNewContext(source,{window:{NBLAccountBridge:bridge,clearTimeout(){},setTimeout(){},location:{assign(){throw Error('No redirect on ambiguous result');}}},document:{getElementById:get,querySelector:()=>null},location:{href:'https://newbeansland.org/studio/creator.html'},fetch,Response,Option:function(){},URL,crypto});
 for(let i=0;i<100&&get('balance').textContent!=='0';i++)await new Promise(r=>setTimeout(r,1));assert.equal(get('balance').textContent,'0');
 await get('buyCredits').click();assert.match(get('createStatus').textContent,/Do not start another checkout/);assert.equal(get('buyCredits').disabled,true);
 await get('buyCredits').click();assert.equal(checkout,1);
});
