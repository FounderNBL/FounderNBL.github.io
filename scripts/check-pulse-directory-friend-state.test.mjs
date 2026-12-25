import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {runInNewContext} from "node:vm";
const source=readFileSync(new URL("../messenger/social-v1.mjs",import.meta.url),"utf8");
const stateLine=source.match(/^const friendDirectory=.*;$/m)?.[0];
const avatarCode=source.slice(source.indexOf("function trustedMediaLink("),source.indexOf("const pulseInitialQuery="));
assert.ok(avatarCode.startsWith("function trustedMediaLink(")&&avatarCode.includes("function trustedAvatarLink("));
const memberCode=source.slice(source.indexOf("function friendDirectoryKey("),source.indexOf("// Public profile deep link"));
const friendsCode=source.slice(source.indexOf("export async function loadFriends("),source.indexOf("async function requestFriend(")).replace("export async","async");
assert.ok(stateLine&&memberCode.includes("function memberListItem(")&&friendsCode.includes("receiveDirectoryFriendSnapshot"));
function fixture(){
 const nodes=[],calls=[],pending=[], badges=[{hidden:false,textContent:"1"}], container={children:[],replaceChildren(...x){this.children=x},append(...x){this.children.push(...x)}}, alert={hidden:false},alertText={textContent:""};
 const state={user:{id:"qa-a"}};let failed=false;
 function element(tag,cls,text){const n={tag,className:cls,textContent:text||"",children:[],dataset:{},disabled:false,events:{},append(...x){this.children.push(...x)},prepend(...x){this.children.unshift(...x)},addEventListener(k,f){this.events[k]=f}};nodes.push(n);return n}
 const controls=()=>nodes.filter(n=>n.dataset.pulseFriendHandle);
 const ctx={state,accountChanged:false,element,document:{querySelectorAll(s){return s.includes("badge")?badges:controls()}},$:(s)=>s==="#friendItems"?container:s==="#pulseFriendRequestAlert"?alert:s==="#pulseFriendRequestAlertText"?alertText:null,
     URL,location:{pathname:"/pulse/"},showPulseMemberInbox(){},safeError:e=>e.message,status(){},SOCIAL_API:"fixture",
     friendListItem:()=>element("div",null,"fixture friend"),assertCurrentAccount(actor){if(!actor||ctx.accountChanged||state.user?.id!==actor)throw Error("account changed")},
     secured:(_,p)=>{calls.push(p);return new Promise((resolve,reject)=>pending.push({action:p.action,resolve,reject}))}};
 const o=runInNewContext(stateLine+"\n"+avatarCode+"\n"+memberCode+"\n"+friendsCode+"\n({memberListItem,receiveDirectoryFriendSnapshot,paintAllDirectoryFriendButtons,directoryFriendState,loadFriends,friendDirectory,trustedMediaLink,trustedAvatarLink})",ctx);
 const add=(handle)=>{o.memberListItem({handle});return controls().at(-1)};
 const snapshot=(rows)=>o.receiveDirectoryFriendSnapshot(state.user.id,rows);
 return {o,state,ctx,calls,pending,add,snapshot,badges,alert};
}
test("directory reconciles friends and both request directions, with case-insensitive handles",()=>{
 const f=fixture(),a=f.add("ShiaNBL"),b=f.add("qa-b"),c=f.add("qa-c"),d=f.add("qa-d");
 assert.equal(a.disabled,true);f.snapshot([{handle:"shianbl",direction:"friends"},{handle:"qa-b",direction:"incoming"},{handle:"qa-c",direction:"outgoing"}]);
 assert.deepEqual([a.textContent,b.textContent,c.textContent,d.textContent],["Friends","Review in Friends","Request sent","Add friend"]);
 assert.deepEqual([a.disabled,b.disabled,c.disabled,d.disabled],[true,true,true,false]);
});
test("late old snapshot cannot erase a newer relationship",async()=>{
 const f=fixture(),b=f.add("qa-b"),p1=f.o.loadFriends(),p2=f.o.loadFriends();
 f.pending[1].resolve({connections:[{handle:"qa-b",direction:"friends"}]});await p2;
 f.pending[0].resolve({connections:[]});await p1;assert.equal(b.textContent,"Friends");assert.equal(b.disabled,true);
});
test("one authorized directory action despite repeated click; result is not re-enabled",async()=>{
 const f=fixture(),b=f.add("qa-b");f.snapshot([]);const p=b.events.click();await b.events.click();
 assert.equal(f.calls.length,1);f.pending[0].resolve({state:"outgoing"});await Promise.resolve();await Promise.resolve();
 assert.equal(f.calls.length,2);assert.equal(f.calls[1].action,"friends_list");f.pending[1].resolve({connections:[{handle:"qa-b",direction:"outgoing"}]});await p;
 assert.equal(b.textContent,"Request sent");assert.equal(b.disabled,true);await b.events.click();assert.equal(f.calls.length,2);
});
test("failed relationship read clears stale controls, badges and alert",async()=>{
 const f=fixture(),b=f.add("qa-b");f.snapshot([]);assert.equal(b.disabled,false);
 const p=f.o.loadFriends();f.pending[0].reject(Error("offline"));await p;
 assert.equal(b.disabled,true);assert.equal(b.textContent,"Friend status unavailable");assert.equal(f.badges[0].hidden,true);assert.equal(f.alert.hidden,true);
});
test("account switch cannot reuse old relationship or late result",async()=>{
 const f=fixture(),b=f.add("qa-b");f.snapshot([]);const p=f.o.loadFriends();f.state.user={id:"qa-other"};f.ctx.accountChanged=true;
 f.o.paintAllDirectoryFriendButtons();assert.equal(b.disabled,true);f.pending[0].resolve({connections:[{handle:"qa-b",direction:"incoming"}]});await p;
 assert.equal(f.o.directoryFriendState("qa-b"),"unknown");await b.events.click();assert.equal(f.calls.length,1);
});
test("conflicting duplicate directions fail closed instead of offering Add",()=>{
 const f=fixture(),b=f.add("qa-b");f.snapshot([{handle:"qa-b",direction:"friends"},{handle:"QA-B",direction:"incoming"},{handle:"qa-b",direction:"outgoing"}]);assert.equal(b.disabled,true);
});

test("directory renders approved first-party and Stream avatars, then falls back for untrusted links",()=>{
 const f=fixture(),fallback="/NBL%20Pulse_Icon.png";
 const cases=[["https://newbeansland.org/pulse/shia-avatar.webp","https://newbeansland.org/pulse/shia-avatar.webp"],["https://www.newbeansland.org/pulse/shia-avatar.webp","https://www.newbeansland.org/pulse/shia-avatar.webp"],["https://example.stream-io-cdn.com/photo.webp","https://example.stream-io-cdn.com/photo.webp"],["http://newbeansland.org/pulse/shia-avatar.webp",fallback],["https://newbeansland.org.evil.example/photo.webp",fallback],["https://user:pass@newbeansland.org/pulse/shia-avatar.webp",fallback],["data:image/png;base64,AAAA",fallback],[undefined,fallback]];
 for(const [avatarUrl,expected] of cases){
  const card=f.o.memberListItem({handle:"qa-avatar",avatarUrl});
  const img=card.children[0];assert.equal(img.tag,"img");assert.equal(img.src,expected);assert.equal(img.alt,"Public profile photo for @qa-avatar");
 }
 // Avatar exception must never widen the post media allowlist.
 assert.equal(f.o.trustedMediaLink("https://newbeansland.org/pulse/shia-avatar.webp"),null);
 assert.equal(f.o.trustedMediaLink("https://example.stream-io-cdn.com/photo.webp"),"https://example.stream-io-cdn.com/photo.webp");
});
