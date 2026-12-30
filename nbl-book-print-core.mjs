// NBL Books Print Studio — candidate files only. Lulu is final authority.
// No API keys, customer upload, checkout, remote file validation or print orders.
import {prepareManuscript} from "./nbl-book-creator-core.mjs";
import {renderStillCoverPdf} from "./studio/still-cover-core.mjs";

export const NBL_PRINT_PACKAGES=Object.freeze([
  Object.freeze({id:"bw_matte",name:"6 × 9 Paperback · Black & white · Matte",pod_package_id:"0600X0900.BW.STD.PB.060UW444.MXX",trimWidth:6,trimHeight:9,pagesPerInch:444}),
  Object.freeze({id:"color_gloss",name:"6 × 9 Paperback · Full color · Gloss",pod_package_id:"0600X0900.FC.STD.PB.080CW444.GXX",trimWidth:6,trimHeight:9,pagesPerInch:444}),
  Object.freeze({id:"square_premium",name:"8.5 × 8.5 Square Paperback · Premium color · Gloss",pod_package_id:"0850X0850.FC.PRE.PB.080CW444.GXX",trimWidth:8.5,trimHeight:8.5,pagesPerInch:444,coverOnly:true})
]);
const BLEED=0.125; // draft cover bleed in inches, not an official dimensions result
const RENDER_MARGIN=0.7; // keep text in a comfortable live area, including gutter
const n=val=>Number(val);
const round=v=>Number(v.toFixed(5));
export function selectPrintPackage(id){
  const pack=NBL_PRINT_PACKAGES.find(x=>x.id===id);
  if(!pack)throw Error("Choose one of the supported NBL print formats.");
  return pack;
}
export function draftCoverDimensions(packageId,pageCount){
  const pack=selectPrintPackage(packageId);
  if(!Number.isInteger(pageCount)||pageCount<32||pageCount>800)throw Error("Choose a final paperback page count between 32 and 800.");
  // Planning dimension ONLY. Verify exact width/height with Lulu Cover Dimensions API.
  const spineIn=pageCount/pack.pagesPerInch+0.06;
  return Object.freeze({widthIn:round(pack.trimWidth*2+spineIn+BLEED*2),
    heightIn:round(pack.trimHeight+BLEED*2),spineIn:round(spineIn),
    bleedIn:BLEED,trimWidth:pack.trimWidth,trimHeight:pack.trimHeight,pageCount,podPackageId:pack.pod_package_id,
    source:"NBL preliminary math; NOT print dimensions approval"});
}
export function checkPrintFiles({interior,cover,pageCount,packageId}={}){
  const errors=[];
  try{selectPrintPackage(packageId);}catch(e){errors.push(e.message);}
  if(!Number.isInteger(pageCount)||pageCount<32||pageCount>800)errors.push("A paperback print candidate needs 32–800 interior pages.");
  if(!interior?.blob||interior.blob.type!=="application/pdf")errors.push("Print interior PDF is missing.");
  if(!cover?.blob||cover.blob.type!=="application/pdf")errors.push("Full-wrap cover PDF is missing.");
  if(interior?.pages!==pageCount)errors.push("Interior page count changed; regenerate the matching cover.");
  if(cover&&(cover.geometry?.pageCount!==pageCount||cover.packageId!==packageId))errors.push("Cover dimensions or package no longer match the interior.");
  return {candidateReady:errors.length===0,luluValidated:false,luluStatus:"NOT_SUBMITTED",errors,
    message:errors.length?errors.join(" "):"Your print candidates are prepared. NBL Print has not checked the files; no print order or payment has occurred."};
}
export function prepareBookPrintQuoteRequest({packageId,pageCount,quantity=1,shippingAddress,shippingOption="MAIL"}={}){
  const pack=selectPrintPackage(packageId);
  if(pack.coverOnly)throw Error("Square book cover design is local-only; estimates are not yet available.");
  if(!Number.isInteger(pageCount)||pageCount<32||pageCount>800)throw Error("Finish pagination before requesting a print quote.");
  if(!Number.isInteger(quantity)||quantity<1||quantity>100)throw Error("Choose 1–100 copies.");
  if(!shippingAddress||typeof shippingAddress!=="object")throw Error("An actual shipping address is required for an NBL Print quote.");
  return {action:"quote",line_items:[{pod_package_id:pack.pod_package_id,page_count:pageCount,quantity}],
    shipping_address:shippingAddress,shipping_option:shippingOption};
}
export function priceFromVerifiedQuote(quote){
  // Never present a guessed Lulu cost or NBL margin as a customer checkout amount.
  if(quote?.ok!==true||quote?.priceEstimate?.finalCheckoutAllowed!==false||
    !Number.isFinite(quote?.priceEstimate?.retailPriceUsd))return null;
  return {amount:quote.priceEstimate.retailPriceUsd,currency:quote.priceEstimate.currency,
    estimate:true,source:quote.source||"NBL Print cost calculation",checkoutAllowed:false};
}
export function luluStatusToBeans(data={}){
  const status=String(data.status||"").toUpperCase();
  const details=Array.isArray(data.errors)?data.errors.filter(x=>typeof x==="string").slice(0,8):[];
  switch(status){
    case "VALIDATED":case "NORMALIZED":
      return {state:"passed_file_validation",message:"NBL Print checked that file and it passed. That isn't a print order yet.",problems:[]};
    case "VALIDATING":case "NORMALIZING":
      return {state:"still_checking",message:"NBL Print is still checking the pages. No need to guess—let's use the result when it arrives.",problems:[]};
    case "ERROR":case "REJECTED":
      return {state:"needs_repair",message:details.length
        ?"Print review found a problem: "+details.join("; ")+". Fix that before we offer printing."
        :"Print review rejected this file. We need its detailed error before guessing at the fix.",problems:details};
    default:return {state:"unverified",message:"NBL Print hasn't confirmed this file. Don't call it print-ready yet.",problems:[]};
  }
}
export function renderPrintInterior(manuscript,JsPdf,packageId){
  const m=prepareManuscript(manuscript),pack=selectPrintPackage(packageId);
  if(pack.coverOnly)throw Error("This square format supports the cover editor only. Prepare the matching illustrated interior separately.");
  if(typeof JsPdf!=="function")throw Error("PDF export is not available in this browser.");
  const doc=new JsPdf({unit:"in",format:[pack.trimWidth,pack.trimHeight],compress:true});
  doc.setProperties({title:m.title,author:m.author,subject:"NBL print candidate — pending print validation"});
  const left=RENDER_MARGIN, right=pack.trimWidth-RENDER_MARGIN, bottom=pack.trimHeight-RENDER_MARGIN;
  let pages=1,y=1.05;
  const newPage=()=>{doc.addPage();pages++;y=RENDER_MARGIN;};
  const text=(value,fontSize=10)=>{
    doc.setFont("helvetica","normal");doc.setFontSize(fontSize);
    // jsPDF text units use 'in' because document units are inches.
    const lines=doc.splitTextToSize(String(value),right-left);
    const step=(fontSize*1.55)/72;
    for(const line of lines){
      if(y+step>bottom)newPage();
      doc.text(line,left,y);y+=step;
    }
  };
  doc.setFont("helvetica","bold");doc.setFontSize(18);
  doc.text(m.title.slice(0,95),pack.trimWidth/2,y,{align:"center"});
  y+=0.55;
  doc.setFont("helvetica","normal");doc.setFontSize(12);
  doc.text("by "+m.author.slice(0,75),pack.trimWidth/2,y,{align:"center"});
  newPage();
  for(const paragraph of m.text.split(/\n/)){
    if(!paragraph.trim()){y+=0.11;if(y>bottom)newPage();continue;}
    text(paragraph);
    y+=0.10;
    if(y>bottom)newPage();
  }
  return {blob:doc.output("blob"),pages,filename:"nbl-interior-candidate.pdf",
    printReady:false,luluValidated:false,packageId,trimIn:[pack.trimWidth,pack.trimHeight]};
}
export function renderPrintCover(manuscript,JsPdf,packageId,pageCount,options={},makeCanvas,geometry){
  const m=prepareManuscript(manuscript),g=geometry||draftCoverDimensions(packageId,pageCount);
  if(g.pageCount!==pageCount||g.podPackageId!==selectPrintPackage(packageId).pod_package_id)throw Error("Cover geometry does not match the selected print package.");
  return {...renderStillCoverPdf({...options,title:m.title,author:m.author,color:options.color||options.coverColor},JsPdf,g,makeCanvas),packageId};
}
