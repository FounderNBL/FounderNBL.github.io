import {prepareManuscript} from "./nbl-book-creator-core.mjs";
import {NBL_PRINT_PACKAGES,renderPrintInterior,renderPrintCover,checkPrintFiles,prepareBookPrintQuoteRequest,draftCoverDimensions,selectPrintPackage} from "./nbl-book-print-core.mjs?v=20261230-nbl-print";
import {drawCover,renderStillCoverPdf,coverPanels} from "./studio/still-cover-core.mjs?v=20261230-nbl-print";
import {layoutBoxes,adjustLayerBox,layerPanel,hitLayer,templateGeometry} from "./studio/still-cover-layout.mjs?v=20261230-nbl-print";

import {mountBookOrderReview} from "./nbl-book-order-review.mjs?v=20261230-nbl-print";
const $=id=>document.getElementById(id);
const $status=$("print-status"),ready=$("print-candidates"),downloadInterior=$("download-interior"),downloadCover=$("download-cover");
const select=$("print-package");
if(!select||!$status)throw new Error("NBL Print Studio page is incomplete.");
for(const pack of NBL_PRINT_PACKAGES){
  const option=document.createElement("option");option.value=pack.id;option.textContent=pack.name;select.append(option);
}
let current=null,artwork=null,backArtwork=null,artEpoch=0,artPending=false,backEpoch=0,backPending=false;
let layerBoxes={},selectedLayer="title",drag=null,lastGeometry=null,lastBoxes=null;
let quoteEpoch=0,quoteOwner=null;
const quoteForm=$("print-quote-form"),quoteStatus=$("print-quote-status"),quoteResult=$("print-quote-result"),quoteButton=$("print-get-quote");
const QUOTE_API="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-books-lulu";
function clearQuote({hide=true}={}){quoteEpoch++;quoteOwner=null;quoteForm.reset();quoteForm.hidden=hide;quoteResult.textContent="";quoteStatus.textContent="Check availability with your NBL account.";}
async function signedQuoteSession(){const bridge=window.NBLAccountBridge;if(!bridge?.getClerk||!bridge?.getToken)return null;const clerk=await bridge.getClerk();const owner=clerk?.user?.id;if(!owner||!clerk?.session)return null;const token=await bridge.getToken();return token&&clerk.user?.id===owner?{clerk,owner,token}:null;}
async function bookQuotePost(token,body){const response=await fetch(QUOTE_API,{method:"POST",redirect:"error",cache:"no-store",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(45000)});const data=await response.json().catch(()=>null);return {ok:response.ok&&data?.ok===true,data};}
async function checkQuoteAvailability(){const epoch=++quoteEpoch,book=current;quoteForm.hidden=true;quoteResult.textContent="";quoteStatus.textContent="Checking print estimate availability…";try{const auth=await signedQuoteSession();if(epoch!==quoteEpoch||book!==current)return;if(!auth){quoteStatus.textContent="Sign in to your NBL account to get a print estimate.";return;}const r=await bookQuotePost(auth.token,{action:"customer_quote_status"});if(epoch!==quoteEpoch||book!==current||auth.clerk.user?.id!==auth.owner)return;if(!r.ok||r.data.customerQuoteEnabled!==true){quoteStatus.textContent="Customer print estimates are not available yet.";return;}quoteOwner=auth.owner;quoteForm.hidden=false;quoteStatus.textContent="Your PDFs stay on this device. This is an estimate, not checkout.";}catch{if(epoch===quoteEpoch)quoteStatus.textContent="Could not check estimate availability. Try preparing your book again.";}}
let reviewBook=null;
const orderReview=mountBookOrderReview({root:$("print-final-review"),call:bookQuotePost,getSession:signedQuoteSession,getBook:()=>reviewBook,getQuoteRequest:b=>{
 if(!quoteForm.reportValidity())throw Error("Complete shipping details.");
 const f=new FormData(quoteForm),address={};
 if(f.get("adult_confirmed")!=="on"||f.get("sharing_confirmed")!=="on")throw Error("Approve shipping details.");
 for(const k of ["name","street1","street2","city","state_code","country_code","postcode"])address[k]=String(f.get(k)||"");
 return {...prepareBookPrintQuoteRequest({packageId:b.packageId,pageCount:b.pages,quantity:Number(f.get("quantity")),shippingAddress:address,shippingOption:String(f.get("shipping_option"))}),adultConfirmed:true,shareAddressWithLulu:true};
},upload:async(token,id,kind,blob)=>{
 const url=new URL(QUOTE_API);url.search=new URLSearchParams({action:"review_upload",id,kind}).toString();
 const response=await fetch(url.href,{method:"POST",redirect:"error",cache:"no-store",headers:{Authorization:"Bearer "+token,"Content-Type":"application/pdf"},body:blob,signal:AbortSignal.timeout(45000)});
 const data=await response.json().catch(()=>null);return {ok:response.ok&&data?.ok===true,data};
}});
quoteForm.addEventListener("input",()=>{quoteEpoch++;quoteResult.textContent="";orderReview.shippingChanged();});
quoteForm.addEventListener("submit",async e=>{e.preventDefault();if(!current||quoteForm.hidden||!quoteOwner||quoteButton.disabled)return;const book=current,epoch=++quoteEpoch;const f=new FormData(quoteForm);const address={};for(const k of ["name","street1","street2","city","state_code","country_code","postcode"])address[k]=String(f.get(k)||"");if(f.get("adult_confirmed")!=="on"||f.get("sharing_confirmed")!=="on")return;quoteButton.disabled=true;quoteResult.textContent="Getting your delivered print estimate…";try{const auth=await signedQuoteSession();if(epoch!==quoteEpoch||book!==current)return;if(!auth||quoteOwner!==auth.owner){clearQuote();quoteStatus.textContent="Sign in again and prepare the book before requesting a quote.";return;}const body=prepareBookPrintQuoteRequest({packageId:select.value,pageCount:book.interior.pages,quantity:Number(f.get("quantity")),shippingAddress:address,shippingOption:String(f.get("shipping_option"))});const result=await bookQuotePost(auth.token,{...body,action:"customer_quote",adultConfirmed:true,shareAddressWithLulu:true});if(epoch!==quoteEpoch||book!==current||auth.clerk.user?.id!==auth.owner)return;const p=result.data?.priceEstimate;if(!result.ok){quoteResult.textContent=result.data?.code==="customer_address_review_required"?"The print service could not verify the address. Review it and try again.":result.data?.code==="customer_quote_limit_or_unavailable"?"The estimate limit was reached or the service is unavailable. Try later.":"Print estimate unavailable. No order or payment was made.";return;}if(result.data.mode!=="CUSTOMER_ESTIMATE_ONLY"||result.data.paidOrdersEnabled!==false||p?.estimate!==true||p?.finalCheckoutAllowed!==false||p?.currency!=="USD"||!Number.isFinite(p.retailPriceUsd)||p.retailPriceUsd<3)throw Error("invalid_quote");const usd=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"});quoteResult.textContent="Estimated total: "+usd.format(p.retailPriceUsd)+". Includes printing and delivery and estimated domestic processing; final fees, sales tax and PDF validation may change the confirmed total. No payment or order."; }catch{if(epoch===quoteEpoch)quoteResult.textContent="Print estimate unavailable. Nothing was ordered or charged.";}finally{quoteButton.disabled=false;}});
const preview=$("print-cover-preview"),coverDetails=$("print-cover-details"),coverOnly=$("print-cover-only");
const coverOptions=()=>({
  title:$("title").value.trim(),author:$("author").value.trim(),
  subtitle:$("print-subtitle").value,backText:$("print-blurb").value,
  color:$("print-cover-color").value,accent:$("print-cover-accent").value,
  layout:select.value==="square_premium"?"freeform":$("print-cover-layout").value,font:$("print-cover-font").value,
  positionX:Number($("print-cover-x").value),positionY:Number($("print-cover-y").value),
  zoom:Number($("print-cover-zoom").value),spineText:$("print-cover-spine").checked,artwork,backArtwork,layerBoxes
});
const pageCount=()=>Number($("print-final-pages").value);
function selectedGeometry(){
 const w=$("print-template-width").value,h=$("print-template-height").value;
 if(w||h)return templateGeometry(selectPrintPackage(select.value),pageCount(),Number(w),Number(h));
 return draftCoverDimensions(select.value,pageCount());
}
function clearTemplate(){ $("print-template-width").value="";$("print-template-height").value="";layerBoxes={}; }
function updateInteractiveControls(){
 const free=coverOptions().layout==="freeform";
 $("print-freeform-controls").hidden=!free;preview.style.cursor=free?"grab":"default";
 $("print-build").disabled=selectPrintPackage(select.value).coverOnly===true;
}
function pointerInches(e){
 const rect=preview.getBoundingClientRect(),g=lastGeometry;
 return {x:(e.clientX-rect.left)*g.widthIn/rect.width,y:(e.clientY-rect.top)*g.heightIn/rect.height};
}
function setBox(id,box){
 const candidate={...layerBoxes,[id]:box};
 // Reject a resize that would hide text before committing the new placement.
 try{drawCover(document.createElement("canvas"),selectedGeometry(),{...coverOptions(),layerBoxes:candidate},16);}
 catch{return;}
 layerBoxes=candidate;invalidate();updateCoverPreview();
}
function setLayer(id){selectedLayer=id;$("print-selected-layer").value=id;}
preview.addEventListener("pointerdown",e=>{
 if(coverOptions().layout!=="freeform"||!lastGeometry||!lastBoxes)return;
 const pt=pointerInches(e),hit=hitLayer(lastBoxes,pt.x,pt.y,selectedLayer);
 if(!hit)return;
 e.preventDefault();setLayer(hit.id);drag={...hit,pt,box:lastBoxes[hit.id],geometry:lastGeometry};
 preview.setPointerCapture(e.pointerId);preview.style.cursor=hit.resize?"nwse-resize":"grabbing";updateCoverPreview();
});
preview.addEventListener("pointermove",e=>{
 if(!drag||!preview.hasPointerCapture(e.pointerId))return;
 const pt=pointerInches(e),panel=coverPanels(drag.geometry)[layerPanel(drag.id)];
 setBox(drag.id,adjustLayerBox(drag.box,panel,pt.x-drag.pt.x,pt.y-drag.pt.y,drag.resize));
});
for(const name of ["pointerup","pointercancel","lostpointercapture"])preview.addEventListener(name,e=>{if(drag){drag=null;preview.style.cursor="grab";}});
preview.addEventListener("keydown",e=>{
 if(coverOptions().layout!=="freeform"||!lastBoxes||!lastGeometry)return;
 const d={ArrowLeft:[-.05,0],ArrowRight:[.05,0],ArrowUp:[0,-.05],ArrowDown:[0,.05]}[e.key];
 if(!d)return;e.preventDefault();setBox(selectedLayer,adjustLayerBox(lastBoxes[selectedLayer],coverPanels(lastGeometry)[layerPanel(selectedLayer)],...d,e.shiftKey));
});
$("print-selected-layer").addEventListener("change",e=>{setLayer(e.target.value);updateCoverPreview();preview.focus();});
$("print-reset-layers").addEventListener("click",()=>{layerBoxes={};invalidate();updateCoverPreview();});
for(const id of ["print-package","print-final-pages"]){$(id).addEventListener("input",clearTemplate);}
for(const id of ["print-template-width","print-template-height"]){$(id).addEventListener("input",()=>{layerBoxes={};invalidate();updateCoverPreview();});}
$("print-cover-layout").addEventListener("input",()=>{layerBoxes={};});

function updateCoverPreview(){
  coverOnly.disabled=true;
  try{
    const g=selectedGeometry(),options=coverOptions();
    updateInteractiveControls(); const result=drawCover(preview,g,{...options,editorPreview:true,selectedLayer},75,{guides:$("print-cover-guides").checked});
    lastGeometry=g;lastBoxes=result.boxes||null;
    preview.hidden=false;
    const notes=[g.widthIn.toFixed(3)+" × "+g.heightIn.toFixed(3)+" in · "+g.source+"; back | spine | front"];
    if(result.backInfo)notes.push("Back artwork: "+Math.floor(result.backInfo.ppi)+" PPI"+(result.backInfo.ppi<300?" — low resolution.":"."));
    if(result.artInfo)notes.push("Artwork: "+Math.floor(result.artInfo.ppi)+" effective PPI"+(result.artInfo.ppi<300?" — below 300 PPI, use higher-resolution art or zoom out.":"."));
    if(options.spineText&&!result.spineText)notes.push("Spine too narrow for this layout; title omitted.");
    if(artPending||backPending)notes.push("Loading artwork…");
    coverDetails.textContent=notes.join(" · ");
    coverOnly.disabled=artPending||backPending||options.title.length<2||options.author.length<2;
  }catch(error){lastGeometry=null;lastBoxes=null;updateInteractiveControls();preview.hidden=true;coverDetails.textContent=error.message;}
}
const notify=(text,kind="info")=>{$status.textContent=text;$status.dataset.kind=kind;};
const invalidate=()=>{current=null;reviewBook=null;orderReview.reset();clearQuote();ready.hidden=true;notify("Print files need a fresh preparation before NBL Print can review them.");};
for(const id of ["title","author","manuscript","print-package","print-final-pages","print-blurb","print-subtitle","print-cover-color","print-cover-accent","print-cover-font","print-cover-layout","print-cover-x","print-cover-y","print-cover-zoom","print-cover-spine"]){
  $(id)?.addEventListener("input",()=>{invalidate();updateCoverPreview();});
}
$("print-cover-guides").addEventListener("change",updateCoverPreview);
const art=$("print-cover-image");
art.addEventListener("change",async()=>{
  const epoch=++artEpoch;invalidate();artwork=null;artPending=false;
  const file=art.files?.[0];
  if(!file){updateCoverPreview();return;}
  if(!/^image\/(png|jpeg)$/.test(file.type)||file.size>6*1024*1024){
    art.value="";updateCoverPreview();notify("Use a JPEG or PNG cover image no bigger than 6 MB.","error");return;
  }
  artPending=true;updateCoverPreview();
  const url=URL.createObjectURL(file);
  try{
    const image=new Image();image.src=url;await image.decode();
    if(epoch!==artEpoch)return;
    if(image.naturalWidth*image.naturalHeight>32000000)throw Error("Choose artwork under 32 megapixels to protect browser memory.");
    artwork=image;
  }catch(e){if(epoch===artEpoch){art.value="";notify(e.message||"Artwork could not be read.","error");}}
  finally{URL.revokeObjectURL(url);if(epoch===artEpoch){artPending=false;updateCoverPreview();}}
});
const backFile=$("print-back-image");
backFile.addEventListener("change",async()=>{
 const epoch=++backEpoch;backArtwork=null;backPending=false;invalidate();
 const file=backFile.files?.[0];if(!file){updateCoverPreview();return;}
 if(!/^image\/(png|jpeg)$/.test(file.type)||file.size>6*1024*1024){backFile.value="";notify("Use a back-cover JPEG or PNG up to 6 MB.","error");updateCoverPreview();return;}
 backPending=true;updateCoverPreview();const url=URL.createObjectURL(file);
 try{const image=new Image();image.src=url;await image.decode();if(epoch!==backEpoch)return;if(image.naturalWidth*image.naturalHeight>32000000)throw Error("Choose artwork under 32 megapixels.");backArtwork=image;}
 catch(e){if(epoch===backEpoch){backFile.value="";notify(e.message,"error");}}
 finally{URL.revokeObjectURL(url);if(epoch===backEpoch){backPending=false;updateCoverPreview();}}
});
updateCoverPreview();
function manuscript(){
  return prepareManuscript({title:$("title").value,author:$("author").value,text:$("manuscript").value});
}
$("print-build").addEventListener("click",()=>{
  current=null;reviewBook=null;orderReview.reset();clearQuote();ready.hidden=true;
  try{
    if(artPending||backPending)throw Error("Wait for artwork to finish loading.");
    const m=manuscript(),pdf=window.jspdf?.jsPDF;
    const interior=renderPrintInterior(m,pdf,select.value);
    if(pageCount()!==interior.pages){clearTemplate();$("print-final-pages").value=String(interior.pages);}
    const g=selectedGeometry();updateCoverPreview();
    const cover=renderPrintCover(m,pdf,select.value,g.pageCount,coverOptions(),undefined,g);
    const check=checkPrintFiles({interior,cover,packageId:select.value,pageCount:interior.pages});
    if(!check.candidateReady)throw Error(check.message);
    current={interior,cover};
    reviewBook={interior:interior.blob,cover:cover.blob,sku:selectPrintPackage(select.value).pod_package_id,pages:interior.pages,packageId:select.value};
    ready.hidden=false;void checkQuoteAvailability();void orderReview.check();
    $("print-pages").textContent=String(interior.pages);
    $("print-size").textContent=cover.geometry.widthIn.toFixed(3)+" × "+cover.geometry.heightIn.toFixed(3)+" in (estimate)";
    notify("Interior and Still cover candidates prepared. NBL Print has not validated them. Review both files before printing.","success");
  }catch(e){notify(e instanceof Error?e.message:"Print preparation failed.","error");}
});
const download=(blob,name)=>{
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2500);
};
coverOnly.addEventListener("click",()=>{
  if(artPending||backPending||coverOnly.disabled)return;
  try{
    const result=renderStillCoverPdf(coverOptions(),window.jspdf?.jsPDF,selectedGeometry());
    download(result.blob,result.filename);
    notify("Cover candidate downloaded. NBL Print has not verified dimensions or files.","success");
  }catch(e){notify(e.message||"Cover PDF could not be created.","error");}
});
downloadInterior.addEventListener("click",()=>{
  if(!current)return;download(current.interior.blob,current.interior.filename);
  notify("Interior candidate downloaded. Still pending NBL Print file validation.");
});
downloadCover.addEventListener("click",()=>{
  if(!current)return;download(current.cover.blob,current.cover.filename);
  notify("Cover candidate downloaded. Dimensions are preliminary until the exact print cover template is checked.");
});
$("print-ask-beans").addEventListener("click",()=>{
  const beansButton=document.querySelector('button[aria-label="Open Beans"]');
  if(!beansButton){notify("Beans chat isn't available on this page right now. You can still work on the book here.","error");return;}
  beansButton.click();
  const input=$("nbl-beans-input");
  if(input){
    const title=$("title").value.trim().slice(0,130);
    input.value="Help me develop ORIGINAL cover art for my "+(title?'book called "'+title+'"':"book")+". Ask about genre, audience, color and visual direction before making the image. I need an original full-wrap paperback design plan. Direct me to Still’s existing book-cover maker at /book-creator.html#print-prep for layout, artwork and export. Do not generate anything without my explicit approval or claim print approval.";
    input.focus();
    input.dispatchEvent(new Event("input",{bubbles:true}));
  }
});
// Customer printing isn't activated by client-side state. This version creates
// local candidate files only. Future server bridge will require ownership,
// upload consent, real Lulu asynchronous validation, exact template, verified
// destination quote, customer approval and payment reconciliation.
