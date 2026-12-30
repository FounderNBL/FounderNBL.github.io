import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {NBL_PRINT_PACKAGES,selectPrintPackage,draftCoverDimensions,checkPrintFiles,
  prepareBookPrintQuoteRequest,priceFromVerifiedQuote,luluStatusToBeans,
  renderPrintInterior,renderPrintCover} from "../nbl-book-print-core.mjs";

function fakeCanvas(){
  const ctx={font:"",measureText(s){return {width:[...s].length*(parseFloat(this.font.match(/([0-9.]+)px/)?.[1])||.2)*.5};},setTransform(){},fillRect(){},strokeRect(){},drawImage(){},fillText(){},save(){},restore(){},translate(){},scale(){},rotate(){},setLineDash(){}};
  return {getContext:()=>ctx,toDataURL:()=>"data:image/jpeg;base64,AA=="};
}
class FakePdf{
  constructor({unit,format}){this.unit=unit;this.format=format;this.pages=1;this.actions=[];}
  setProperties(props){this.props=props;}
  setFont(){} setFontSize(){} setFillColor(){} setTextColor(){} rect(){} addImage(){}
  splitTextToSize(s){return String(s).match(/.{1,46}/g)||[""];}
  text(t,x,y){this.actions.push([t,x,y]);} addPage(){this.pages++;}
  output(mode){assert.equal(mode,"blob");return {type:"application/pdf",size:250};}
}
const sample={title:"NBL Print Test",author:"Test Author",text:"A book chapter for NBL with real words and ideas. ".repeat(1600)};
test("Lulu official known paperback candidates use migration-safe dotted identifiers",()=>{
  assert.equal(NBL_PRINT_PACKAGES.length,3);
  assert.equal(NBL_PRINT_PACKAGES.filter(p=>!p.coverOnly).length,2);
  assert.ok(NBL_PRINT_PACKAGES.every(p=>/^[A-Z0-9]{9}\.[A-Z0-9]{2}\.[A-Z0-9]{3}\.[A-Z0-9]{2}\.[A-Z0-9]{8}\.[A-Z0-9]{3}$/.test(p.pod_package_id)));
  assert.throws(()=>selectPrintPackage("fabricated"));
});
test("cover size and spine are a preliminary calculation and never Lulu approval",()=>{
  const result=draftCoverDimensions("bw_matte",120);
  assert.equal(result.heightIn,9.25);
  assert.equal(result.spineIn,Number((120/444+.06).toFixed(5)));
  assert.equal(result.widthIn,Number((12.25+120/444+.06).toFixed(5)));
  for(const pages of [31,801,120.1])assert.throws(()=>draftCoverDimensions("bw_matte",pages));
  for(const pages of [32,800])assert.equal(draftCoverDimensions("bw_matte",pages).pageCount,pages);
  assert.match(result.source,/NOT Lulu/);
  assert.throws(()=>draftCoverDimensions("bw_matte",-1));
});
test("renders separate interior and wraparound cover candidates",()=>{
  const interior=renderPrintInterior(sample,FakePdf,"bw_matte");
  const cover=renderPrintCover(sample,FakePdf,"bw_matte",interior.pages,{backText:"Read a story.",coverColor:"#1b4c6f"},fakeCanvas);
  assert.equal(interior.blob.type,"application/pdf");
  assert.equal(cover.blob.type,"application/pdf");
  assert.equal(cover.pages,1);
  assert.equal(cover.geometry.pageCount,interior.pages);
  assert.equal(interior.printReady,false);assert.equal(cover.printReady,false);
  const gate=checkPrintFiles({interior,cover,pageCount:interior.pages,packageId:"bw_matte"});
  assert.equal(gate.candidateReady,true);
  assert.equal(gate.luluValidated,false);
  assert.equal(gate.luluStatus,"NOT_SUBMITTED");
  assert.equal(checkPrintFiles({interior,cover:{...cover,geometry:{...cover.geometry,pageCount:interior.pages+1}},packageId:"bw_matte",pageCount:interior.pages}).candidateReady,false);
  assert.equal(checkPrintFiles({interior,pageCount:interior.pages,packageId:"bw_matte"}).candidateReady,false);
});
test("only actual verified quotes may show a customer estimate",()=>{
  assert.equal(priceFromVerifiedQuote({priceEstimate:{retailPriceUsd:4}}),null);
  const q=priceFromVerifiedQuote({ok:true,priceEstimate:{currency:"USD",retailPriceUsd:14.35,finalCheckoutAllowed:false},source:"Lulu"});
  assert.equal(q.amount,14.35);assert.equal(q.checkoutAllowed,false);
  const r=prepareBookPrintQuoteRequest({packageId:"bw_matte",pageCount:120,quantity:2,shippingAddress:{country_code:"US"}});
  assert.equal(r.action,"quote");assert.equal(r.line_items[0].quantity,2);
});
test("Lulu's result is translated without inventing an approval",()=>{
  assert.equal(luluStatusToBeans({status:"VALIDATING"}).state,"still_checking");
  assert.equal(luluStatusToBeans({status:"ERROR",errors:["fonts not embedded"]}).state,"needs_repair");
  assert.equal(luluStatusToBeans({status:"NORMALIZED"}).state,"passed_file_validation");
  assert.equal(luluStatusToBeans({}).state,"unverified");
});
test("website print UI is opt-in and does not include a print-job or checkout path",()=>{
  const html=readFileSync(new URL("../book-creator.html",import.meta.url),"utf8");
  const js=readFileSync(new URL("../nbl-book-print-studio.mjs",import.meta.url),"utf8");
  for(const field of ["print-prep","print-package","print-cover-image","print-build","print-ask-beans","download-cover","download-interior"])
    assert.match(html,new RegExp('id="'+field+'"'));
  assert.match(html,/Lulu validation|Lulu validates/);
  assert.match(html,/src="\/nbl-world-header\.js/);
  assert.match(html,/src="\/nbl-book-print-studio\.mjs\?v=20261229-freeform-cover"/);
  assert.match(html,/id="print-cover-preview"/);
  assert.match(js,/renderPrintInterior\(/);assert.match(js,/renderPrintCover\(/);
  assert.doesNotMatch(js,/api\.lulu\.com|\/print-jobs\/|checkout\.sessions|\.upload\(/);
  assert.match(js,/const QUOTE_API="https:\/\/tvypdakofcrlvnwporhh\.supabase\.co\/functions\/v1\/nbl-books-lulu"/);
  assert.match(js,/Authorization:"Bearer "\+token/);
  assert.match(js,/customer_quote_status/);
  assert.match(js,/CUSTOMER_ESTIMATE_ONLY/);
  assert.match(js,/paidOrdersEnabled!==false/);
  assert.match(html,/name="adult_confirmed" type="checkbox" required/);
  assert.match(html,/name="sharing_confirmed" type="checkbox" required/);
  assert.match(js,/not validated|not verified/i);
});

test("uses the actual site account bridge, not the checkout-only billing bridge",()=>{
 const js=readFileSync(new URL("../nbl-book-print-studio.mjs",import.meta.url),"utf8");
 const header=readFileSync(new URL("../nbl-world-header.js",import.meta.url),"utf8");
 assert.match(header,/window\.NBLAccountBridge\s*=\s*\{\s*getClerk:getNblClerk,\s*getToken:getNblBeansAuthToken/);
 assert.match(js,/const bridge=window\.NBLAccountBridge/);
 assert.doesNotMatch(js,/window\.NBLBillingBridge/);
});
