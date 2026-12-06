// NBL Playwright equipment: one on-demand repair lane, no service or model calls.
// Run from repository root with @playwright/test and required browsers installed.
//   node scripts/nbl-playwright-repair.mjs check
//   node scripts/nbl-playwright-repair.mjs repair
//   node scripts/nbl-playwright-repair.mjs agents  (official Codex agent definitions)
//   node scripts/nbl-playwright-repair.mjs self-test
import { spawnSync } from "node:child_process";
import { readFileSync, writeFileSync, lstatSync } from "node:fs";
import { resolve } from "node:path";
import assert from "node:assert/strict";
const title = "Pulse has a separate Messenger link without an embedded call or chat frame";
const spec = "tests/browser/messenger-clerk-isolation.spec.mjs";
const file = "pulse/home/index.html";
const anchor = '<a class="btn btn-gray" href="/pulse/connect/">Pulse Connect</a>';
const link = '<a class="btn btn-gray" href="/messenger/">Messenger</a>';
const projects = ["chromium", "mobile-chromium"];
const allowedProcedure = Object.freeze({op:"insert-after-unique-anchor",require:'id="view-menu"',absent:'href="/messenger/"',anchor,insert:link});
function validProcedure(p) {
  return p && Object.keys(p).length === Object.keys(allowedProcedure).length && Object.entries(allowedProcedure).every(([k,v])=>p[k]===v);
}
// Read only the single known equipment entry from an explicitly supplied local,
 // authorized private checkout. Never download, execute or log book contents.
function readBook(text) {
  const match = text.match(/<!-- NBL_EQUIPMENT_PLAYWRIGHT_001_BEGIN -->\s*```json\s*([\s\S]*?)\s*```\s*<!-- NBL_EQUIPMENT_PLAYWRIGHT_001_END -->/);
  if (!match || text.split("<!-- NBL_EQUIPMENT_PLAYWRIGHT_001_BEGIN -->").length !== 2) return false;
  try {
    const x = JSON.parse(match[1]);
    return (x.schema === "nbl.master-code-book.equipment.v1" &&
      x.id === "playwright-001" && x.recipeId === "pulse-messenger-menu-link-v1" &&
      x.repository === "FounderNBL/FounderNBL.github.io" &&
      x.target === file && x.test === spec &&
      JSON.stringify(x.projects) === JSON.stringify(projects) &&
      x.status === "source-regression-verified" && x.executionAuthorized === false &&
      x.category === "navigation" && x.subcategory === "missing-route" && validProcedure(x.procedure)) ? x.procedure : false;
  } catch { return false; }
}
function bookAvailable() {
  const path = process.env.NBL_MASTER_CODE_BOOK_PATH;
  if (!path) return false;
  try { return readBook(readFileSync(path, "utf8")); } catch { return false; }
}
function recipe(source, procedure) {
  if (!validProcedure(procedure) || source.includes(procedure.absent) || source.split(procedure.anchor).length !== 2 ||
      !source.includes(procedure.require)) return null;
  return source.replace(procedure.anchor, procedure.anchor + procedure.insert);
}
function classify(report, exitCode) {
  const matches = [];
  function walk(s) {
    for (const p of s.specs || []) if (p.title === title) matches.push(...(p.tests || []));
    for (const x of s.suites || []) walk(x);
  }
  walk(report);
  if (matches.length !== 2 || !projects.every(p => matches.some(t => t.projectName === p)) ||
      matches.some(t => t.expectedStatus !== "passed" || t.results?.length !== 1))
    return "unverified";
  if (exitCode === 0 && matches.every(t => t.results[0].status === "passed")) return "pass";
  if (exitCode !== 0 && matches.every(t => {
    const result = t.results[0];
    const msg = (result.errors || []).map(e => e.message || "").join("\n") + (result.error?.message || "");
    return result.status === "failed" && /toBeVisible|toHaveCount/.test(msg) &&
      /Messenger|messenger\//.test(msg) && /element\(s\) not found|Received: 0|received.*not found/i.test(msg);
  })) return "missing-messenger";
  return "unresolved";
}
function run() {
  const env = {...process.env};
  delete env.NBL_BASE_URL; // never run repair against production
  delete env.NBL_BROWSER_MATRIX;
  env.CI = "1";
  const cli = resolve("node_modules/@playwright/test/cli.js");
  const child = spawnSync(process.execPath, [cli, "test", spec, "--grep", title,
    ...projects.map(p => "--project="+p), "--workers=1", "--retries=0", "--reporter=json"], {
    env, encoding:"utf8", maxBuffer: 8*1024*1024, timeout:120000
  });
  if (child.error || child.signal || child.status == null) return "unverified";
  try { return classify(JSON.parse(child.stdout), child.status); }
  catch { return "unverified"; }
}
function safeTarget() {
  const target = resolve(file);
  for (const part of ["pulse","pulse/home",file]) {
    const info = lstatSync(resolve(part));
    if (info.isSymbolicLink()) throw Error("symlink rejected");
  }
  if (!lstatSync(target).isFile()) throw Error("not a regular file");
  return target;
}
function repair() {
  const procedure = bookAvailable();
  if (!procedure) return {before:"unverified",after:"book-unavailable",changed:false};
  const before = run();
  if (before !== "missing-messenger") return {before, after:before, changed:false};
  const target = safeTarget();
  const old = readFileSync(target,"utf8"), next = recipe(old,procedure);
  if (!next) return {before, after:"unresolved", changed:false};
  // Local isolated checkout only. Do not change tests or commit/deploy.
  writeFileSync(target,next);
  let after = "unverified";
  try { after = run(); }
  finally { if (after !== "pass") writeFileSync(target,old); }
  return {before,after,changed:after === "pass"};
}
function selfTest() {
  const original = '<section id="view-menu">'+anchor+'</section>';
  assert.equal(recipe(original,allowedProcedure),'<section id="view-menu">'+anchor+link+'</section>');
  assert.equal(recipe(original+original,allowedProcedure),null);
  assert.equal(recipe(recipe(original,allowedProcedure),allowedProcedure),null);
  assert.equal(recipe(anchor,allowedProcedure),null);
  const sample = (status, error="") => ({suites:[{specs:[{title,tests:projects.map(projectName=>({
    projectName,expectedStatus:"passed",results:[{status,errors:error?[{message:error}]:[]}]
  }))}]}]});
  assert.equal(classify(sample("passed"),0),"pass");
  assert.equal(classify(sample("skipped"),0),"unresolved");
  assert.equal(classify(sample("failed","toBeVisible Messenger element(s) not found"),1),"missing-messenger");
  assert.equal(classify(sample("failed","toBeVisible unrelated element(s) not found"),1),"unresolved");
  assert.equal(classify({},0),"unverified");
  assert.equal(classify(sample("passed"),1),"unresolved");
  const entry = {schema:"nbl.master-code-book.equipment.v1",id:"playwright-001",
    recipeId:"pulse-messenger-menu-link-v1",repository:"FounderNBL/FounderNBL.github.io",
    target:file,test:spec,projects,status:"source-regression-verified",executionAuthorized:false,
    category:"navigation",subcategory:"missing-route",procedure:allowedProcedure};
  const fixture = x => "<!-- NBL_EQUIPMENT_PLAYWRIGHT_001_BEGIN -->\n```json\n"+JSON.stringify(x)+"\n```\n<!-- NBL_EQUIPMENT_PLAYWRIGHT_001_END -->";
  assert.deepEqual(readBook(fixture(entry)),allowedProcedure);
  assert.equal(readBook(fixture({...entry,procedure:{...allowedProcedure,insert:"unapproved"}})),false);
  assert.equal(readBook(fixture({...entry,target:"index.html"})),false);
  assert.equal(readBook(fixture({...entry,executionAuthorized:true})),false);
  assert.equal(readBook(fixture(entry)+fixture(entry)),false);
  assert.equal(readBook(""),false);
  console.log("16 offline assertions passed; browser execution is separate.");
}
const command = process.argv[2];
if (command === "self-test") selfTest();
else if (command === "agents") {
  // Official free definitions; actual Codex execution is subject to account limits.
  const result = spawnSync(process.execPath,[resolve("node_modules/@playwright/test/cli.js"),
    "init-agents","--loop=codex"],{stdio:"inherit"});
  process.exitCode = result.status ?? 1;
} else if (command === "check" || command === "repair") {
  const receipt = command === "repair" ? repair() : {after:run(),changed:false};
  console.log(JSON.stringify(receipt));
  process.exitCode = receipt.after === "pass" ? 0 : 1;
} else { console.error("Choose check, repair, agents or self-test"); process.exitCode=2; }
