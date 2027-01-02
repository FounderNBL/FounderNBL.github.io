import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";

const read = (path) => readFileSync(new URL("../../" + path, import.meta.url), "utf8");
const html = read("studio/creator.html");
const js = read("studio/creator.js");
const css = read("studio/creator.css");

test("NBL Studios creator preview remains independent and gated even when linked", () => {
  assert.match(html, /<title>Create · NBL Studios/);
  assert.match(html, /id="createForm"/);
  assert.match(html, /id="buyCredits"/);
  assert.match(html, /New credit purchases remain disabled/);
  assert.match(html, /src="\.\/creator\.js(?:\?v=[A-Za-z0-9_-]+)?"/);
  assert.ok(css.includes(".columns"));
});

test("the creator uses NBL auth and the protected server-only generation door", () => {
  assert.match(js, /NBLAccountBridge/);
  assert.match(js, /getToken/);
  for (const action of ['"models"', '"wallet"', '"generate_confirmed"', '"my_creation_status"']) {
    assert.ok(js.includes(action), "Missing studio action " + action);
  }
  assert.match(read("studio/nbl-video-intent.mjs"), /reference_image_credit_cost/);
  assert.match(js,/rightsConfirmed|confirmedVideoBody/);
  assert.match(js,/retainPendingVideo\(sessionStorage,attempt\)/);
  assert.doesNotMatch(js,/request\(STUDIO_API,"generate"/);
  assert.match(js, /requires_start_image/);
  assert.doesNotMatch(js, /RUNWAY_API_KEY|SUPABASE_SERVICE_ROLE_KEY|sk_live_/);
  assert.doesNotMatch(js, /innerHTML|eval\(/);
});

test("secure checkout is account bound and cannot navigate to an arbitrary host", () => {
  assert.match(js, /studios_500/);
  assert.ok(js.includes('["checkout.stripe.com", "buy.stripe.com"].includes(url.hostname)'), "checkout must use an exact Stripe hostname allowlist");
  assert.match(js, /url\.protocol !== "https:"/);
  assert.match(js, /"PRICE_CHECKOUT_HELD"/);
  assert.match(js, /crypto\.randomUUID\(\)/);
});


test("Studio customer UI cannot offer image creation or non-video model catalogs",()=>{
  assert.doesNotMatch(html,/id="imageTab"|>Still Image</);
  assert.match(html,/href="\/studio\/google\.html\?kind=video&amp;mode=text">Text to Video<\/a>/);
  assert.match(html,/href="\/studio\/google\.html\?kind=video&amp;mode=image">Image to Video · Upload image<\/a>/);
  assert.doesNotMatch(html,/href="[^"]*[?&]kind=image(?:[&"]|&amp;)/);
  assert.match(js,/const mediaKind = "video"/);
  assert.match(js,/data\.models\.filter\(model => model\.media_kind === "video"\)/);
  assert.doesNotMatch(js,/els\.imageTab\.addEventListener/);
  assert.match(js,/renderOwnedStudioResult\(els\.output,\{taskId:t,kind:"video"/);
 assert.match(read("studio/still-save-generated.mjs"),/document\.createElement\(kind==="image"\?"img":"video"\)/);
 assert.doesNotMatch(js,/result\.outputUrl/);
});

 test("Founder access hides customer commerce without removing the customer release guard",()=>{for(const id of ["residentCommerce","residentQuote","residentReleaseNote","residentPricing"])assert.match(html,new RegExp('id="'+id+'"[^>]*hidden'));assert.match(js,/!accessKnown\|\|founder/);assert.match(js,/if\(founder\|\|!accessKnown\)return/);assert.match(js,/!accessKnown\s*\|\|\s*\(!founder/);});
