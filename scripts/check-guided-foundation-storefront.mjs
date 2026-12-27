import assert from "node:assert/strict";
import {test} from "node:test";
import {readFileSync} from "node:fs";
const p=readFileSync(new URL("../pricing.html",import.meta.url),"utf8");
const w=readFileSync(new URL("../university-storefront.js",import.meta.url),"utf8");
test("website honest default, exact checkout route and no false receipt",()=>{assert.match(p,/Guided Foundation — \$54.99 USD once/);assert.match(p,/id="nblu-pay" class="action" disabled/);assert.match(w,/data.route==="stripe_checkout_session"/);assert.match(w,/Only a verified NBL payment receipt and enrollment/);assert.doesNotMatch(w,/data.checkoutUrl\|\|data.portalUrl/);});
