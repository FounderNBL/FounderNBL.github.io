import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const inspect=read(".github/agents/the-health-inspector.agent.md");
const repair=read(".github/agents/the-fixer.agent.md");
const contract=read("docs/maintenance/NBL_MAINTENANCE_CHARACTER.md");
const tools=s=>JSON.parse(s.match(/^tools:\s*(\[[^\n]+\])/m)?.[1]||"null");

test("Doc is the Founder-approved name for one character with two existing technical modes",()=>{
  assert.match(inspect,/^name: Doc - Inspect$/m);
  assert.match(repair,/^name: Doc - Repair$/m);
  assert.match(inspect,/Founder-named New Beansland Maintenance character/);
  assert.match(repair,/Founder-named New Beansland Maintenance character/);
  assert.match(contract,/INSPECTOR\.HEALTH/);
  assert.match(contract,/FIXER\.REPAIR/);
  assert.match(contract,/Founder-approved character name \(December 1, 2026\): Doc/);
});
test("inspect stays read-only, repair remains scoped and Founder-approved",()=>{
  for(const s of [inspect,repair]){
    assert.match(s,/disable-model-invocation: true/);
    assert.match(s,/Shared character contract:/);
  }
  assert.deepEqual(tools(inspect),["read","search","github/*","playwright/*","cloudflare-docs/*"]);
  assert.deepEqual(tools(repair),["read","search","edit","execute","github/*","playwright/*","cloudflare-docs/*"]);
  assert.match(inspect,/Never|never/);
  assert.match(repair,/Founder/);
  assert.match(repair,/never self-merge|Never self-merge|Do not auto-merge/);
  assert.match(contract,/No auto-dispatch or paid agent calls/);
  assert.match(contract,/records-only/);
});
