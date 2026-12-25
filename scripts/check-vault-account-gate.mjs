import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=name=>readFileSync(new URL("../"+name,import.meta.url),"utf8");
const vault=read("vault.html");
const bank=read("customer-bank.html");
const ui=read("assets/bank/bank-ui.mjs");
const client=read("assets/bank/bank-client.mjs");
const pricing=read("pricing.html");
const plans=read("nbl-product-plans.js");

test("Vault is a compatibility redirect to the single customer Bank",()=>{
  assert.match(vault,/location\.replace\("\/customer-bank\.html#vault-view"/);
  assert.match(vault,/NBL usage is now in the Account Center/);
  assert.doesNotMatch(vault,/functions\/v1\/nbl-vault/);
});

test("Bank renders authoritative usage and membership without a second meter",()=>{
  assert.match(bank,/id="membership-card"/);
  assert.match(bank,/id="vault-view"/);
  assert.match(bank,/id="tool-usage"/);
  assert.match(ui,/r\.membership/);
  assert.match(ui,/r\.vault/);
  assert.doesNotMatch(ui,/loadMeter|billing\.meter/);
  assert.match(client,/view=bank_status|call\("bank_status"/);
});

test("current prices and seven-day trial use approved public values",()=>{
  for(const value of ["$24.99/month","$40/month","$100/month","$9.99 one-time"])assert.ok(plans.includes(value));
  assert.match(plans,/Seven days or up to 20 successful replies/);
  assert.match(pricing,/20 successful replies during a seven-day free trial/);
  assert.match(plans,/status:"LEGACY"/);
  assert.doesNotMatch(pricing,/Choose Beans Starter|schedule a \$4\.99 Beans Starter charge/);
});
