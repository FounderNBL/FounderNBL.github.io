import {test} from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const load=name=>readFileSync(new URL("../"+name,import.meta.url),"utf8");
test("live free Beans copy matches enforced 20 reply / seven-day trial rules",()=>{
 const header=load("nbl-world-header.js");
 const price=load("pricing.html");
 const terms=load("terms.html");
 const plans=load("nbl-product-plans.js");
 const account=load("account.html");
 assert.match(header,/20 replies for up to seven days/);
 assert.match(price,/20 successful replies during a seven-day free trial/);
 assert.match(terms,/seven-day free Beans trial with up to 20 successful replies/);
 assert.match(plans,/Seven days or up to 20 successful replies/);
 assert.match(account,/Open membership in NBL Account Center/);
 assert.doesNotMatch(account,/data-account-billing-plan="beans"/);
 assert.doesNotMatch(account,/beansAutoStarter/);
});
