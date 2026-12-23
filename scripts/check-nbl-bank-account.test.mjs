import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";

const read=name=>readFileSync(new URL("../"+name,import.meta.url),"utf8");
const account=read("account.html");
const bank=read("customer-bank.html");
const client=read("assets/bank/bank-client.mjs");
const ui=read("assets/bank/bank-ui.mjs");

test("My Account hands balances and memberships to one Bank destination",()=>{
  assert.match(account,/href="\/customer-bank\.html#balances"/);
  assert.match(account,/href="\/customer-bank\.html#membership-card"/);
  assert.doesNotMatch(account,/nblBankStatement|nblBagBalance|renderMembership|renderBag/);
});

test("Bank uses signed Clerk requests for statements, receipts and moves",()=>{
  for(const value of [
    'status:s=>call("bank_status"',
    'statement:({from,to,cursor},s)=>call("bank_statement"',
    'receipt:(reference,s)=>call("bank_receipt"',
    'confirm:(confirmationId,s)=>call("bank_confirm_move"'
  ]) assert.ok(client.includes(value),value);
  assert.match(client,/Authorization:"Bearer "\+bearer/);
  assert.match(ui,/scope===s&&!!s\?\.key/);
  assert.match(ui,/scope!==s|scope===s/);
  assert.match(bank,/id="bank-activity"/);
});
