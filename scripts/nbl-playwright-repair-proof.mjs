// Independent exercise of the repair equipment against the actual broken source.
// Only writes a disposable checkout overlay; never writes product source, commits,
// deploys, invokes AI, or copies the private Master Code Book into public source.
import {mkdtempSync,mkdirSync,readFileSync,copyFileSync,writeFileSync,symlinkSync,rmSync,readdirSync,lstatSync} from "node:fs";
import {join,resolve} from "node:path";
import {tmpdir} from "node:os";
import {execFileSync,spawnSync} from "node:child_process";
import assert from "node:assert/strict";
const root=process.cwd(),file="pulse/home/index.html";
const original=readFileSync(resolve(root,file));
const temp=mkdtempSync(join(tmpdir(),"nbl-pw-proof-"));
const overlay=join(temp,"site");
const marker="<!-- NBL_EQUIPMENT_PLAYWRIGHT_001_BEGIN -->";
const end="<!-- NBL_EQUIPMENT_PLAYWRIGHT_001_END -->";
const fixture={schema:"nbl.master-code-book.equipment.v1",id:"playwright-001",
 recipeId:"pulse-messenger-menu-link-v1",repository:"FounderNBL/FounderNBL.github.io",
 target:file,test:"tests/browser/messenger-clerk-isolation.spec.mjs",
 projects:["chromium","mobile-chromium"],status:"source-regression-verified",executionAuthorized:false,
 category:"navigation",subcategory:"missing-route",procedure:{op:"insert-after-unique-anchor",require:'id="view-menu"',absent:'href="/messenger/"',anchor:'<a class="btn btn-gray" href="/pulse/connect/">Pulse Connect</a>',insert:'<a class="btn btn-gray" href="/messenger/">Messenger</a>'}};
function mirror(src,dst,excluded){
 mkdirSync(dst,{recursive:true});
 for(const entry of readdirSync(src)){
  if(excluded.has(entry)||entry.startsWith("."))continue;
  const from=join(src,entry);
  if(lstatSync(from).isSymbolicLink())continue;
  symlinkSync(from,join(dst,entry));
 }
}
try{
 // Mirror only the committed public checkout paths; the editable target is copied.
 mkdirSync(overlay);
 const names=execFileSync("git",["ls-tree","--name-only","HEAD"],{cwd:root,encoding:"utf8"}).trim().split("\n");
 for(const name of names){
  if(name.startsWith(".")||["pulse","tests","scripts","playwright.config.mjs"].includes(name))continue;
  const from=join(root,name);
  if(!lstatSync(from).isSymbolicLink())symlinkSync(from,join(overlay,name));
 }
 mirror(join(root,"pulse"),join(overlay,"pulse"),new Set(["home"]));
 mirror(join(root,"pulse","home"),join(overlay,"pulse","home"),new Set(["index.html"]));
 copyFileSync(join(root,file),join(overlay,file));
 for(const name of ["scripts","tests/browser"])mkdirSync(join(overlay,name),{recursive:true});
 for(const name of ["scripts/nbl-playwright-repair.mjs","tests/browser/messenger-clerk-isolation.spec.mjs","playwright.config.mjs"])
  copyFileSync(join(root,name),join(overlay,name));
 symlinkSync(join(root,"node_modules"),join(overlay,"node_modules"),"dir");
 const book=join(temp,"fixture-book.md");
 // Synthetic matching entry: proves the selector contract, not private host access.
 writeFileSync(book,marker+"\n"+String.fromCharCode(96).repeat(3)+"json\n"+JSON.stringify(fixture)+"\n"+String.fromCharCode(96).repeat(3)+"\n"+end);
 const env={...process.env,NBL_PLAYWRIGHT_REPAIR_PORT:"4174",
   NBL_MASTER_CODE_BOOK_PATH:process.env.NBL_MASTER_CODE_BOOK_PATH?resolve(process.env.NBL_MASTER_CODE_BOOK_PATH):book,CI:"1"};
 delete env.NBL_BASE_URL;
 delete env.NBL_BROWSER_MATRIX;
 const result=spawnSync(process.execPath,["scripts/nbl-playwright-repair.mjs","repair"],{
  cwd:overlay,env,encoding:"utf8",timeout:150000,maxBuffer:8*1024*1024
 });
 const receipt={exit:result.status,runnerOutput:result.stdout?.trim()||"",error:result.error?.code||null,
  bookMode:process.env.NBL_MASTER_CODE_BOOK_PATH?"authorized-local":"synthetic-contract",
  originalUnchanged:original.equals(readFileSync(join(root,file)))};
 console.log(JSON.stringify(receipt));
 assert.equal(result.status,0);
 assert.deepEqual(JSON.parse(result.stdout.trim()),{before:"missing-messenger",after:"pass",changed:true});
 assert.ok(!original.equals(readFileSync(join(overlay,file))));
 assert.equal(receipt.originalUnchanged,true);
}finally{rmSync(temp,{recursive:true,force:true});}
