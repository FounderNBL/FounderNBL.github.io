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
