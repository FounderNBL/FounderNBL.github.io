import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const header=readFileSync("nbl-world-header.js","utf8");
const account=readFileSync("account.html","utf8");
const bank=readFileSync("customer-bank.html","utf8");
const bankUi=readFileSync("assets/bank/bank-ui.mjs","utf8");

test("current plans use one authenticated Bank checkout; legacy Starter is not offered",()=>{
  for(const plan of ["nbl_basic","nbl_plus","founders_deluxe","topup_500"])assert.match(bank,new RegExp(`data-bank-billing-plan="${plan}"`));
  assert.doesNotMatch(bank,/data-bank-billing-plan="beans"/);
  assert.doesNotMatch(account,/data-account-billing-plan="beans"/);
  assert.match(bankUi,/window\.NBLBillingBridge\.checkout\(plan\)/);
  assert.match(bank,/legacy-starter-cancel/);
  assert.match(header,/getNblBeansAuthToken\(\)/);
  assert.match(header,/const route=portal\?"\/billing\/portal":"\/billing\/checkout"/);
  assert.match(header,/NBL_CHAT_GATEWAY_API\}\x24\{route\}/);
});
test("Stripe hosted Checkout session return URL is accepted without allowing arbitrary domains",()=>{
  assert.match(header,/\["buy\.stripe\.com","checkout\.stripe\.com","billing\.stripe\.com"\]\.includes\(url\.hostname\)/);
  assert.match(header,/url\.protocol!=="https:"/);
  assert.match(header,/trustedNblBillingDestination\(destination\)/);
  assert.doesNotMatch(header,/\["buy\.stripe\.com","billing\.stripe\.com"\]\.includes\(url\.hostname\)/);
});
