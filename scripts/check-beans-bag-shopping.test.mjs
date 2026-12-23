import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const read=p=>readFileSync(new URL("../"+p,import.meta.url),"utf8");
const account=read("account.html");
const beans=read("nbl-beans-experience.js");
const shopping=read("nbl-beans-shopping.js");
const header=read("nbl-world-header.js");
const bank=read("customer-bank.html");
test("Bag, Beans membership and billing live together in the Bank",()=>{
  assert.ok(account.includes('id="membershipCard"'));
  assert.ok(account.includes('id="nblBagCard"'));
  assert.ok(account.includes('href="/customer-bank.html#membership-card"'));
  assert.ok(account.includes('href="/customer-bank.html#balances"'));
  assert.ok(bank.includes('data-bank-billing-plan="nbl_basic"'));
  assert.doesNotMatch(bank,/data-bank-billing-plan="beans"/);
  assert.ok(bank.includes('id="balances"'));
  assert.ok(bank.includes('id="bank-activity"'));
});
test("No fictional Bag spending or charge without a verified entitlement",()=>{
  assert.ok(bank.includes('Adding Beanies is not open yet'));
  assert.ok(!account.includes('data-account-billing-plan="bag"'));
  assert.ok(!account.includes("Bag checkout completed"));
  assert.ok(beans.includes('input.value="Help me navigate New Beansland'));
  assert.ok(beans.includes('I must confirm any purchase myself'));
  assert.ok(!beans.includes("Bag charged"));
});
test("Beans has real site destinations to help customers shop",()=>{
  for(const page of ["/customer-bank.html#balances","/customer-bank.html#membership-card","/pricing.html","/pulse/","/books.html"]){
    assert.ok(beans.includes(page),"missing "+page);
  }
  assert.ok(beans.includes('data-nbl-beans-prompt="Help me explore New Beansland'));
});

test("Beans routes private balances to Bank without duplicating them",()=>{
  assert.ok(!beans.includes("fetch("));
  assert.ok(!shopping.includes("nbl-bag?view=mine"));
  assert.ok(!shopping.includes("getToken"));
  assert.ok(shopping.includes("customer-bank.html#balances"));
  assert.ok(shopping.includes("does not duplicate private account records"));
  assert.ok(shopping.includes('if(!bagDetails.open)'));
  assert.ok(header.includes('nbl-beans-shopping.js?v=20261118-live-bag-guide'));
});
