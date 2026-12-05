import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const code=readFileSync(new URL("../account.html",import.meta.url),"utf8");
test("Bank UI uses signed-in read-only routes with stale-session protection",()=>{for(const s of ['bankRead("statement",bankOffset)','bankRead("company")','bankStillCurrent(id,sid,epoch)','Authorization:"Bearer "+t','bankRows.replaceChildren()','bankCompany.hidden=true','li.textContent=','method:"GET"'])assert.ok(code.includes(s),s);assert.ok(!code.includes('bankRows.innerHTML'));});
test("Bank company panel starts hidden and own statement uses existing Bag",()=>{assert.ok(code.includes('id="nblBankCompany" hidden'));assert.ok(code.includes('id="nblBankStatement"'));assert.ok(code.includes('nbl-bag?view=mine'));});
