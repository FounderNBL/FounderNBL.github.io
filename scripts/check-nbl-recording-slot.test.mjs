import {test} from 'node:test';
import assert from 'node:assert/strict';
import {savedSlotIdentity,sameSavedSlot,mutateSavedSlot} from '../studio/recording-slot.mjs';
// Deferred IDB transaction fixture: its read sees the committed value when serviced,
// then put/delete and completion happen in that one transaction. No real device storage.
function fixture(initial){
 let current=initial,txs=[],writes=0;
 return {get current(){return current},get writes(){return writes},next(){return txs.shift()},transaction(name,mode){
 assert.equal(name,'projects');assert.equal(mode,'readwrite');
 const request={};let action=null,aborted=false;
 const tx={abort(){if(aborted)return;aborted=true;tx.onabort?.()},objectStore(){return {
 get(key){assert.equal(key,'latest');return request;},put(value,key){assert.equal(key,'latest');action=()=>{current=value;writes++}},delete(key){assert.equal(key,'latest');action=()=>{current=undefined;writes++}}
 }},service(){if(aborted)return;request.result=current;request.onsuccess?.();if(aborted)return;action?.();tx.oncomplete?.()}};
 txs.push(tx);return tx;
 }};
}
test('slot identity includes opaque token and exact name',()=>{assert.equal(sameSavedSlot(savedSlotIdentity({saveToken:'a',name:'same'}),savedSlotIdentity({saveToken:'b',name:'same'})),false);assert.equal(sameSavedSlot(null,null),true)});
test('two competing tabs: stale delete cannot remove replacement',async()=>{const a={saveToken:'a',name:'Song A'},b={saveToken:'b',name:'Song B'},db=fixture(a),expected=savedSlotIdentity(a);const write=mutateSavedSlot(db,expected,b);const del=mutateSavedSlot(db,expected,null);db.next().service();await write;db.next().service();await assert.rejects(del,/changed in another tab/);assert.deepEqual(db.current,b);assert.equal(db.writes,1)});
test('same-name replacement has new token and stale save fails',async()=>{const a={saveToken:'a',name:'Song'},b={saveToken:'b',name:'Song'},db=fixture(a),expected=savedSlotIdentity(a);const first=mutateSavedSlot(db,expected,b);const stale=mutateSavedSlot(db,expected,{saveToken:'c',name:'Song'});db.next().service();await first;db.next().service();await assert.rejects(stale,/changed in another tab/);assert.equal(db.current.saveToken,'b')});
test('reviewed exact deletion succeeds without touching another slot',async()=>{const a={saveToken:'a',name:'Song'},db=fixture(a);const result=mutateSavedSlot(db,savedSlotIdentity(a),null);db.next().service();await result;assert.equal(db.current,undefined);assert.equal(db.writes,1)});
test('closed page before transaction read or open cancels write',async()=>{const a={saveToken:'a',name:'Song'},db=fixture(a);let active=true,registered=0;const pending=mutateSavedSlot(db,savedSlotIdentity(a),null,{active:()=>active,register:()=>registered++,unregister:()=>registered--});active=false;db.next().service();await assert.rejects(pending,/Session closed/);assert.deepEqual(db.current,a);assert.equal(registered,0);assert.equal(db.writes,0);await assert.rejects(mutateSavedSlot(db,null,a,{active:()=>false}),/Session closed/)});
