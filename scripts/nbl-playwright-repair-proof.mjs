// Independent exercise of the repair equipment against the actual broken source.
// Only writes a disposable checkout overlay; never writes product source, commits,
// deploys, invokes AI, or copies the private Master Code Book into public source.
import {mkdtempSync,mkdirSync,readFileSync,copyFileSync,writeFileSync,symlinkSync,rmSync,readdirSync,lstatSync,realpathSync} from "node:fs";
import {isAbsolute,join,relative,sep} from "node:path";
import {tmpdir} from "node:os";
import {execFileSync,spawnSync} from "node:child_process";
import assert from "node:assert/strict";
const root=realpathSync(process.cwd()),file="pulse/home/index.html";
const baseline="f18096559f2573dc9f9c419b9c0da2e5f5d531e5";
const suppliedBook=process.env.NBL_MASTER_CODE_BOOK_PATH;
if(!suppliedBook||!isAbsolute(suppliedBook))throw Error("An authorized absolute Book path is required.");
const book=realpathSync(suppliedBook);
if(!relative(root,book).startsWith(".."+sep)||!lstatSync(book).isFile())
 throw Error("Keep the authorized Book in its private checkout.");
const original=readFileSync(join(root,file));
const before=execFileSync("git",["show",baseline+":"+file],{cwd:root});
const temp=mkdtempSync(join(tmpdir(),"nbl-pw-proof-"));
const overlay=join(temp,"site");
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
 // Replay the exact failing Git blob, even after the draft contains the fix.
 mkdirSync(overlay);
 const names=execFileSync("git",["ls-tree","--name-only","HEAD"],{cwd:root,encoding:"utf8"}).trim().split("\n");
 for(const name of names){
  if(name.startsWith(".")||["pulse","tests","scripts","playwright.config.mjs"].includes(name))continue;
  const from=join(root,name);
  if(!lstatSync(from).isSymbolicLink())symlinkSync(from,join(overlay,name));
 }
 mirror(join(root,"pulse"),join(overlay,"pulse"),new Set(["home"]));
 mirror(join(root,"pulse","home"),join(overlay,"pulse","home"),new Set(["index.html"]));
 writeFileSync(join(overlay,file),before);
 for(const name of ["scripts","tests/browser"])mkdirSync(join(overlay,name),{recursive:true});
 for(const name of ["scripts/nbl-playwright-repair.mjs","tests/browser/messenger-clerk-isolation.spec.mjs","playwright.config.mjs"])
  copyFileSync(join(root,name),join(overlay,name));
 symlinkSync(join(root,"node_modules"),join(overlay,"node_modules"),"dir");
 const env={...process.env,NBL_PLAYWRIGHT_REPAIR_PORT:"4174",
   NBL_MASTER_CODE_BOOK_PATH:book,CI:"1"};
 delete env.NBL_BASE_URL;
 delete env.NBL_BROWSER_MATRIX;
 const result=spawnSync(process.execPath,["scripts/nbl-playwright-repair.mjs","repair"],{
  cwd:overlay,env,encoding:"utf8",timeout:150000,maxBuffer:8*1024*1024
 });
 const receipt={exit:result.status,runnerOutput:result.stdout?.trim()||"",error:result.error?.code||null,
  bookMode:"authorized-local",baseline,
  originalUnchanged:original.equals(readFileSync(join(root,file)))};
 console.log(JSON.stringify(receipt));
 assert.equal(result.status,0);
 assert.deepEqual(JSON.parse(result.stdout.trim()),{before:"missing-messenger",after:"pass",changed:true});
 assert.ok(!before.equals(readFileSync(join(overlay,file))));
 assert.equal(receipt.originalUnchanged,true);
}finally{rmSync(temp,{recursive:true,force:true});}
