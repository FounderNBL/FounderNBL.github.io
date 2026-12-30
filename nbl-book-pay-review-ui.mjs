// Reusable custom print pay review control for the existing Books creator.
// Host supplies authenticated backend dispatch; never supplies amount or URL.
export function mountPayForYourBook({root,call,quoteRequest,reviewId,retentionVersion='books-fulfillment-v1',retentionLabel}){
 const doc=root.ownerDocument, make=(tag,text)=>{const e=doc.createElement(tag);if(text)e.textContent=text;return e};
 const title=make('h3','Pay for your book'),status=make('p','Checking print checkout availability…'),quote=make('button','Review final offer'),accept=make('input'),label=make('label'),pay=make('button','Pay for your book');
 accept.type='checkbox';accept.disabled=true;label.append(accept,doc.createTextNode(retentionLabel||'I approve the exact price and the stated private file retention terms.'));pay.disabled=true;quote.disabled=true;root.replaceChildren(title,status,quote,label,pay);
 let offer,ready=false,busy=false;
 const callApi=async(action,body={})=>{const r=await call({action,...body});if(!r?.ok)throw Error('held');return r};
 function hold(){ready=false;offer=undefined;quote.disabled=true;accept.disabled=true;pay.disabled=true;status.textContent='Checkout is not open. No payment or print order has been submitted.'}
 function sync(){pay.disabled=busy||!ready||!offer||!accept.checked||Date.now()>=offer.expiresAtMs}
 accept.addEventListener('change',sync);
 quote.addEventListener('click',async()=>{if(!ready||busy)return;busy=true;quote.disabled=true;pay.disabled=true;try{
  offer=await callApi('customer_final_offer',{reviewId,quoteRequest});if(!Number.isSafeInteger(offer.amountCents)||!Number.isSafeInteger(offer.taxCents)||!offer.offerSha||!offer.orderId||offer.expiresAtMs<=Date.now())throw Error('invalid');
  status.textContent='Exact total: '+(offer.amountCents/100).toLocaleString('en-US',{style:'currency',currency:'USD'})+' (including '+(offer.taxCents/100).toLocaleString('en-US',{style:'currency',currency:'USD'})+' sales tax). Review and approve before proceeding.';
  accept.checked=false;accept.disabled=false;
 }catch{hold()}finally{busy=false;sync()}});
 pay.addEventListener('click',async()=>{if(pay.disabled)return;busy=true;sync();try{
  await callApi('customer_final_offer_approve',{orderId:offer.orderId,offerSha:offer.offerSha,amountCents:offer.amountCents,consent:{version:retentionVersion,approved:true}});
  await callApi('customer_checkout_prepare',{orderId:offer.orderId});
  const result=await callApi('customer_checkout_screen',{orderId:offer.orderId});
  const u=new URL(result.checkoutUrl);if(u.protocol!=='https:'||u.hostname!=='checkout.stripe.com'||u.username||u.password||u.port||result.amountCents!==offer.amountCents||result.taxCents!==offer.taxCents||result.paymentSubmitted!==false||!u.pathname.startsWith('/c/pay/'))throw Error('invalid');
  const a=make('a','Continue to secure payment page');a.href=u.href;a.rel='noopener noreferrer';status.replaceChildren(doc.createTextNode('No payment submitted. '),a);ready=false;accept.disabled=true;quote.disabled=true;
 }catch{hold()}finally{busy=false;sync()}});
 void callApi('customer_final_offer_status').then(r=>{if(r.checkoutScreenEnabled===true&&typeof retentionLabel==='string'&&retentionLabel.trim()){ready=true;quote.disabled=false;status.textContent='Review your exact print price before you pay.'}else hold()}).catch(hold);
}
