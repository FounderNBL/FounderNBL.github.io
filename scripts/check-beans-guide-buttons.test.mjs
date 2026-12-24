import assert from "node:assert/strict";
import test from "node:test";
import {readFileSync} from "node:fs";
import vm from "node:vm";
const source=readFileSync(new URL("../nbl-world-header.js",import.meta.url),"utf8");
const start=source.indexOf("  const appendBeansServiceActions="),end=source.indexOf("  const appendBeansMessage=",start);
assert.ok(start>=0&&end>start);
function links(urls){
 const element=()=>({children:[],setAttribute(){},append(x){this.children.push(x)},get childElementCount(){return this.children.length}});
 const host=element();
 vm.runInNewContext(source.slice(start,end)+"\nappendBeansServiceActions(host,items);",{URL,host,items:urls.map(url=>({label:"Open",url})),document:{createElement:element}});
 return host.children.flatMap(group=>group.children.map(x=>x.href));
}
test("only exact official Kidz and World guide roots open, existing music door stays intact",()=>{
 const allowed=["https://kidz.newbeansland.org/","https://nblworld.com/","https://newbeansland.org/studio/?track=still-walking"];
 assert.deepEqual(links(allowed),allowed);
 assert.deepEqual(links(["https://kidz.newbeansland.org/?pay=1","https://nblworld.com/checkout","https://nblworld.com/#x","https://nblworld.com.evil.invalid/","http://nblworld.com/","https://user@nblworld.com/","https://newbeansland.org/books.html?checkout=1"]),[]);
});

test("private creation links allow only the authenticated history door or exact job UUID",()=>{
 const base="https://newbeansland.org/studio/my-creations.html",job="12345678-1234-4234-8234-123456789abc";
 const valid=[base,base+"?job="+job];
 assert.deepEqual(links(valid),valid);
 assert.deepEqual(links([base+"?job=bad",base+"?job="+job+"&job="+job,base+"?job="+job+"&checkout=1",base+"?token=secret",base+"?job="+job+"#x",base+"/extra","https://newbeansland.org.evil.invalid/studio/my-creations.html?job="+job,"https://user@newbeansland.org/studio/my-creations.html?job="+job]),[]);
 assert.deepEqual(links([base,base]),[base]);
});
