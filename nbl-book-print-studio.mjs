import {prepareManuscript} from "./nbl-book-creator-core.mjs";
import {NBL_PRINT_PACKAGES,renderPrintInterior,renderPrintCover,checkPrintFiles,prepareBookPrintQuoteRequest} from "./nbl-book-print-core.mjs";

const $=id=>document.getElementById(id);
const $status=$("print-status"),ready=$("print-candidates"),downloadInterior=$("download-interior"),downloadCover=$("download-cover");
const select=$("print-package");
if(!select||!$status)throw new Error("NBL Print Studio page is incomplete.");
for(const pack of NBL_PRINT_PACKAGES){
  const option=document.createElement("option");option.value=pack.id;option.textContent=pack.name;select.append(option);
}
let current=null,artworkDataUrl="";
let quoteEpoch=0,quoteOwner=null;
const quoteForm=$("print-quote-form"),quoteStatus=$("print-quote-status"),quoteResult=$("print-quote-result"),quoteButton=$("print-get-quote");
const QUOTE_API="https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-books-lulu";
function clearQuote({hide=true}={}){quoteEpoch++;quoteOwner=null;quoteForm.reset();quoteForm.hidden=hide;quoteResult.textContent="";quoteStatus.textContent="Check availability with your NBL account.";}
async function signedQuoteSession(){const bridge=window.NBLBillingBridge;if(!bridge?.getClerk||!bridge?.getToken)return null;const clerk=await bridge.getClerk();const owner=clerk?.user?.id;if(!owner||!clerk?.session)return null;const token=await bridge.getToken();return token&&clerk.user?.id===owner?{clerk,owner,token}:null;}
async function bookQuotePost(token,body){const response=await fetch(QUOTE_API,{method:"POST",redirect:"error",cache:"no-store",headers:{Authorization:"Bearer "+token,"Content-Type":"application/json"},body:JSON.stringify(body),signal:AbortSignal.timeout(45000)});const data=await response.json().catch(()=>null);return {ok:response.ok&&data?.ok===true,data};}
async function checkQuoteAvailability(){const epoch=++quoteEpoch,book=current;quoteForm.hidden=true;quoteResult.textContent="";quoteStatus.textContent="Checking print estimate availability…";try{const auth=await signedQuoteSession();if(epoch!==quoteEpoch||book!==current)return;if(!auth){quoteStatus.textContent="Sign in to your NBL account to get a print estimate.";return;}const r=await bookQuotePost(auth.token,{action:"customer_quote_status"});if(epoch!==quoteEpoch||book!==current||auth.clerk.user?.id!==auth.owner)return;if(!r.ok||r.data.customerQuoteEnabled!==true){quoteStatus.textContent="Customer print estimates are not available yet.";return;}quoteOwner=auth.owner;quoteForm.hidden=false;quoteStatus.textContent="Your PDFs stay on this device. This is an estimate, not checkout.";}catch{if(epoch===quoteEpoch)quoteStatus.textContent="Could not check estimate availability. Try preparing your book again.";}}
quoteForm.addEventListener("input",()=>{quoteEpoch++;quoteResult.textContent="";});
quoteForm.addEventListener("submit",async e=>{e.preventDefault();if(!current||quoteForm.hidden||!quoteOwner||quoteButton.disabled)return;const book=current,epoch=++quoteEpoch;const f=new FormData(quoteForm);const address={};for(const k of ["name","street1","street2","city","state_code","country_code","postcode"])address[k]=String(f.get(k)||"");if(f.get("adult_confirmed")!=="on"||f.get("sharing_confirmed")!=="on")return;quoteButton.disabled=true;quoteResult.textContent="Getting your delivered print estimate…";try{const auth=await signedQuoteSession();if(epoch!==quoteEpoch||book!==current)return;if(!auth||quoteOwner!==auth.owner){clearQuote();quoteStatus.textContent="Sign in again and prepare the book before requesting a quote.";return;}const body=prepareBookPrintQuoteRequest({packageId:select.value,pageCount:book.interior.pages,quantity:Number(f.get("quantity")),shippingAddress:address,shippingOption:String(f.get("shipping_option"))});const result=await bookQuotePost(auth.token,{...body,action:"customer_quote",adultConfirmed:true,shareAddressWithLulu:true});if(epoch!==quoteEpoch||book!==current||auth.clerk.user?.id!==auth.owner)return;const p=result.data?.priceEstimate;if(!result.ok){quoteResult.textContent=result.data?.code==="customer_address_review_required"?"Lulu could not verify the address. Review it and try again.":result.data?.code==="customer_quote_limit_or_unavailable"?"The estimate limit was reached or the service is unavailable. Try later.":"Print estimate unavailable. No order or payment was made.";return;}if(result.data.mode!=="CUSTOMER_ESTIMATE_ONLY"||result.data.paidOrdersEnabled!==false||p?.estimate!==true||p?.finalCheckoutAllowed!==false||p?.currency!=="USD"||!Number.isFinite(p.retailPriceUsd)||p.retailPriceUsd<3)throw Error("invalid_quote");const usd=new Intl.NumberFormat("en-US",{style:"currency",currency:"USD"});quoteResult.textContent="Estimated total: "+usd.format(p.retailPriceUsd)+". Includes printing and delivery and estimated domestic processing; final fees, sales tax and PDF validation may change the confirmed total. No payment or order."; }catch{if(epoch===quoteEpoch)quoteResult.textContent="Print estimate unavailable. Nothing was ordered or charged.";}finally{quoteButton.disabled=false;}});
function updateCoverPreview(){
  $("print-preview-title").textContent=$("title").value.trim()||"Your book title";
  $("print-preview-author").textContent=$("author").value.trim()||"Your author name";
  $("print-cover-preview").style.backgroundColor=$("print-cover-color").value;
  $("print-cover-preview").style.backgroundImage=artworkDataUrl?'linear-gradient(#0009,#0002),url("'+artworkDataUrl+'")':"none";
}
updateCoverPreview();
const notify=(text,kind="info")=>{$status.textContent=text;$status.dataset.kind=kind;};
const invalidate=()=>{current=null;clearQuote();ready.hidden=true;notify("Print files need a fresh preparation before Lulu can review them.");};
for(const id of ["title","author","manuscript","print-package","print-blurb","print-cover-color"]){
  $(id)?.addEventListener("input",()=>{invalidate();updateCoverPreview();});
}
const art=$("print-cover-image");
art.addEventListener("change",async()=>{
  invalidate();
  const file=art.files?.[0];
  if(!file){artworkDataUrl="";updateCoverPreview();return;}
  if(!/^image\/(png|jpeg)$/.test(file.type)||file.size>6*1024*1024){
    artworkDataUrl="";art.value="";updateCoverPreview();notify("Use a JPEG or PNG cover image no bigger than 6 MB.","error");return;
  }
  artworkDataUrl=await new Promise((resolve,reject)=>{
    const reader=new FileReader();reader.onerror=()=>reject(Error("Cover image could not be read."));reader.onload=()=>resolve(reader.result);reader.readAsDataURL(file);
  }).catch(e=>{notify(e.message,"error");return "";});
  updateCoverPreview();
});
function manuscript(){
  return prepareManuscript({title:$("title").value,author:$("author").value,text:$("manuscript").value});
}
$("print-build").addEventListener("click",()=>{
  current=null;clearQuote();ready.hidden=true;
  try{
    const m=manuscript(),pdf=window.jspdf?.jsPDF;
    const interior=renderPrintInterior(m,pdf,select.value);
    const cover=renderPrintCover(m,pdf,select.value,interior.pages,{
      backText:$("print-blurb").value,coverColor:$("print-cover-color").value,artworkDataUrl
    });
    const check=checkPrintFiles({interior,cover,packageId:select.value,pageCount:interior.pages});
    if(!check.candidateReady)throw Error(check.message);
    current={interior,cover};
    ready.hidden=false;void checkQuoteAvailability();
    $("print-pages").textContent=String(interior.pages);
    $("print-size").textContent=cover.geometry.widthIn.toFixed(3)+" × "+cover.geometry.heightIn.toFixed(3)+" in (estimate)";
    notify("Beans helped prepare your interior and wraparound cover drafts. Lulu has NOT validated them or approved an order. Review both files and do not submit payment.","success");
  }catch(e){notify(e instanceof Error?e.message:"Print preparation failed.","error");}
});
const download=(blob,name)=>{
  const url=URL.createObjectURL(blob),a=document.createElement("a");
  a.href=url;a.download=name;document.body.append(a);a.click();a.remove();
  setTimeout(()=>URL.revokeObjectURL(url),2500);
};
downloadInterior.addEventListener("click",()=>{
  if(!current)return;download(current.interior.blob,current.interior.filename);
  notify("Interior candidate downloaded. Still pending Lulu's official file validation.");
});
downloadCover.addEventListener("click",()=>{
  if(!current)return;download(current.cover.blob,current.cover.filename);
  notify("Cover candidate downloaded. Dimensions are preliminary until Lulu's exact cover template is checked.");
});
$("print-ask-beans").addEventListener("click",()=>{
  const beansButton=document.querySelector('button[aria-label="Open Beans"]');
  if(!beansButton){notify("Beans chat isn't available on this page right now. You can still work on the book here.","error");return;}
  beansButton.click();
  const input=$("nbl-beans-input");
  if(input){
    const title=$("title").value.trim().slice(0,130);
    input.value="Help me develop ORIGINAL cover art for my "+(title?'book called "'+title+'"':"book")+". Ask about genre, audience, color and visual direction before making the image. I need a cover suited to a full-wrap paperback; do not claim Lulu approved it.";
    input.focus();
    input.dispatchEvent(new Event("input",{bubbles:true}));
  }
});
// Customer printing isn't activated by client-side state. This version creates
// local candidate files only. Future server bridge will require ownership,
// upload consent, real Lulu asynchronous validation, exact template, verified
// destination quote, customer approval and payment reconciliation.
