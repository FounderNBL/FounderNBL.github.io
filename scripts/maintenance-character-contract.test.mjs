import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const inspect=read(".github/agents/the-health-inspector.agent.md");
const repair=read(".github/agents/the-fixer.agent.md");
const contract=read("docs/maintenance/NBL_MAINTENANCE_CHARACTER.md");
const tools=s=>JSON.parse(s.match(/^tools:\\s*(\\[[^\\n]+\\])/m)?.[1]||"null");

test("NBL Maintenance is one character with two existing technical modes",()=>{
  assert.match(inspect,/^name: NBL Maintenance - Inspect$/m);
  assert.match(repair,/^name: NBL Maintenance - Repair$/m);
  assert.match(inspect,/same New Beansland maintenance character|one New Beansland maintenance character/);
  assert.match(repair,/same New Beansland maintenance character/);
  assert.match(contract,/INSPECTOR\\.HEALTH/);
  assert.match(contract,/FIXER\\.REPAIR/);
  assert.match(contract,/Founder has \\*\\*not\\*\\* selected a final personal character name/);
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
