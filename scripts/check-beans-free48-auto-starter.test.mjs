import test from "node:test";
import assert from "node:assert/strict";
import vm from "node:vm";
import {readFileSync} from "node:fs";
const account=readFileSync(new URL("../account.html",import.meta.url),"utf8");
const bank=readFileSync(new URL("../customer-bank.html",import.meta.url),"utf8");
const plans=readFileSync(new URL("../nbl-product-plans.js",import.meta.url),"utf8");
test("NBL free signup is card-free, 20 replies, seven days, basic AI only",()=>{
  assert.match(plans,/Seven days or up to 20 successful replies/);
  assert.match(plans,/No card required/);
  assert.match(bank,/data-bank-billing-plan="nbl_basic"/);
  assert.match(account,/Open membership in NBL Account Center/);
});
test("Legacy Starter supports status and cancellation, not new enrollment",()=>{
  assert.match(bank,/id="legacy-starter"[^>]+hidden/);
  assert.match(bank,/id="legacy-starter-cancel"/);
  assert.match(bank,/data-bank-billing-plan="nbl_basic"/);
  assert.doesNotMatch(bank,/beansAutoStarter/);
  assert.doesNotMatch(bank,/starter_auto_enroll/);
  assert.doesNotMatch(account,/data-account-billing-plan="beans"/);
  assert.match(plans,/Existing authorized Starter schedules only/);
});
test("Account page inline scripts still compile",()=>{
  const inline=[...account.matchAll(/<script(?:\s[^>]*)?>([\s\S]*?)<\/script>/g)].map(x=>x[1]).filter(Boolean);
  assert.ok(inline.length>=1);
  for(const s of inline)new vm.Script(s,{filename:"account.html-inline.js"});
});
