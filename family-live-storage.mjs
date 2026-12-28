// Source candidate for account.html. No auto request, checkout, child data or AI.
const ORIGIN='https://newbeansland.org',PREFIX='/functions/v1/nbl-account/family/live-storage/';
const UUID=/^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i;
export function createFamilyStorageBrowserClient({origin,getToken,fetcher=fetch}={}){
 if(origin!==ORIGIN||typeof getToken!=='function')return null;
 async function call(action,b,child=false){
  const headers={'content-type':'application/json'};
  if(!child){const t=await getToken();if(typeof t!=='string'||!/^\S+$/.test(t))throw Error('Sign in as your adult first.');headers.authorization='Bearer '+t;}
  const r=await fetcher(ORIGIN+PREFIX+action,{method:'POST',credentials:'same-origin',cache:'no-store',redirect:'error',headers,body:JSON.stringify(b)});
  const x=await r.json().catch(()=>null);
  if(r.status===401)throw Error(action==='delete'||action==='return-parent'?'For this protected action, sign in again.':'Sign in to your own adult account.');
  if(r.status===423)throw Error('Saved learning is not open yet. Free Kidz activities remain available.');
  if(!r.ok||x?.ok!==true||x.storageOnly!==true||x.aiEnabled!==false||Object.hasOwn(x,'sessionToken'))throw Error('Family storage is not confirmed. Free Kidz activities remain available.');
  return x;
 }
 return {profiles:()=>call('profiles',{}),billing:()=>call('billing-status',{}),checkout:plan=>call('checkout',{plan}),enroll:consentId=>call('enroll',{consentId}),open:profileId=>call('open-session',{profileId}),review:profileId=>call('review',{profileId}),revoke:profileId=>call('revoke',{profileId}),delete:profileId=>call('delete',{profileId}),returnParent:()=>call('return-parent',{}),readProgress:()=>call('read-progress',{},true),saveProgress:(activityKey,progress)=>call('save-progress',{activityKey,progress},true)};
}
// Parent controls are separate from the consent form. The personally initiated
// public notice is one child's permission; no nickname or real child identity
// is entered, and checkout is optional and separate from creating a profile.
export function mountFamilyStorageSetup({root,client,readPermission,beginReauthentication,onChildMode,confirmAction=()=>false,returnRequested=false,paymentPending=false,onCheckout}={}){
 if(!root||!client||typeof readPermission!=='function'||typeof beginReauthentication!=='function'||typeof onChildMode!=='function')return false;
 const el=(tag,text)=>{const n=document.createElement(tag);if(text)n.textContent=text;return n;};
 const button=t=>{const b=el('button',t);b.type='button';return b;};
 const title=el('h2','Saved Kidz profiles'),message=el('p','Free Kidz activities need no account. Check saved profiles when you are ready.'),check=button('Check saved profiles'),panel=el('div');
 const leave=button('Grown-up: sign in again'),finish=button('Confirm return to adult');
 message.setAttribute('role','status');root.replaceChildren(title,message,leave,finish,check,panel);
 let busy=false,childMode=returnRequested===true,awaitingPayment=paymentPending===true,paymentChecks=0;
 function updateReturn(){leave.hidden=finish.hidden=!childMode;check.disabled=busy||childMode;} updateReturn();
 async function run(f){if(busy)return;busy=true;check.disabled=leave.disabled=finish.disabled=true;try{await f();}catch(e){message.textContent=e.message;}finally{busy=false;leave.disabled=finish.disabled=false;updateReturn();}}
 function controls(profiles,paid,permission,checkoutEnabled,storageEnabled){
  panel.replaceChildren();
  for(const p of profiles){if(!UUID.test(p.id??'')||!/^kidz_[a-f0-9]{12}$/.test(p.username??''))continue;
   const item=el('div',p.username+' '),open=button('Use saved profile'),review=button('Review progress'),revoke=button('Withdraw permission'),del=button('Delete saved profile');
   open.disabled=!storageEnabled||!paid||p.active!==true||p.permissionCurrent!==true;
   open.onclick=()=>run(async()=>{const r=await client.open(p.id);if(r.mode!=='child'||r.sessionCookieIssued!==true||r.profileId!==p.id)throw Error('Child session not confirmed.');childMode=true;panel.replaceChildren();updateReturn();await onChildMode({profileId:p.id,client});});
   review.onclick=()=>run(async()=>{const r=await client.review(p.id);message.textContent='Saved progress: '+JSON.stringify(r.progress);});
   revoke.onclick=()=>run(async()=>{if(await confirmAction('Withdraw permission and stop saved progress?')!==true)return;await client.revoke(p.id);await refresh();});
   del.onclick=()=>run(async()=>{if(await confirmAction('Delete this child profile and its saved progress?')!==true)return;await client.delete(p.id);await refresh();});
   item.append(open,review,revoke,del);panel.append(item);
  }
  if(permission?.stage==='verified'&&UUID.test(permission.challengeId??'')){
   if(paid&&storageEnabled){const create=button('Create and start saved profile');create.onclick=()=>run(async()=>{const created=await client.enroll(permission.challengeId),id=created.profile?.id;if(!UUID.test(id??''))throw Error('Saved profile was not confirmed.');const r=await client.open(id);if(r.mode!=='child'||r.sessionCookieIssued!==true||r.profileId!==id)throw Error('Saved profile created. Check saved profiles to open it.');childMode=true;panel.replaceChildren();updateReturn();await onChildMode({profileId:id,client});});panel.append(create);}
   else if(checkoutEnabled&&storageEnabled){for(const [plan,label] of [['kidz_basic','Kidz Basic $4.99/month'],['kidz_plus','Kidz Plus $9.99/month'],['nbl_family','NBL Family $19.99/month']]){const b=button(label);b.onclick=()=>run(async()=>{const r=await client.checkout(plan),u=new URL(r.checkoutUrl);if(r.checkoutStatus!=='awaiting_adult_payment'||u.origin!=='https://checkout.stripe.com'||u.username||u.password)throw Error('Checkout not confirmed.');if(typeof onCheckout==='function'){onCheckout(u.href);return;}const a=el('a','Continue to Stripe checkout');a.href=u.href;a.rel='noopener noreferrer';panel.append(a);});panel.append(b);}}
  }
 }
 async function refresh(){if(childMode)return;const [p,b,n]=await Promise.all([client.profiles(),client.billing(),readPermission()]);if(!Array.isArray(p.profiles))throw Error('Profiles not confirmed.');if(awaitingPayment&&b.paid===true)awaitingPayment=false;
  message.textContent=awaitingPayment?'Verifying your payment. Please wait.':b.storageEnabled!==true?'Parent controls are ready. Saved learning is not open yet.':b.paid===true?'Paid storage verified.':'Choose a saved-learning plan, or keep using free Kidz activities.';
  controls(p.profiles,b.paid===true,n,b.checkoutEnabled===true&&!awaitingPayment,b.storageEnabled===true);
  if(awaitingPayment&&paymentChecks++<3)setTimeout(()=>{if(awaitingPayment&&!childMode)void run(refresh);},3500);
  else if(awaitingPayment)message.textContent='Payment is not confirmed yet. Check saved profiles again shortly; do not pay twice.';}
 leave.onclick=()=>run(async()=>{if(await confirmAction('Sign out and sign back in as the adult to leave saved learning?')!==true)return;await beginReauthentication();});
 const completeReturn=async()=>{const a=await client.returnParent();if(a.mode!=='adult')throw Error('Adult session not confirmed. Sign in again.');childMode=false;updateReturn();await refresh();};
 finish.onclick=()=>run(completeReturn);
 if(childMode){message.textContent='Returning to parent controls…';void run(completeReturn);}
 check.onclick=()=>run(refresh);
 // Read-only status is loaded once when the parent intentionally opens this disclosure.
 const disclosure=root.closest?.('details');let looked=false;
 const initial=()=>{if(!looked&&!childMode&&disclosure?.open){looked=true;void run(refresh);}};
 disclosure?.addEventListener?.('toggle',initial);initial();return true;
}

// Use only from adult account mount, after explicit sign-out confirmation.
export function createFamilyParentReauthentication({origin,clerk,navigate}={}){
 if(origin!==ORIGIN||typeof clerk?.signOut!=='function'||typeof navigate!=='function')return null;
 return async()=>{await clerk.signOut();const back=ORIGIN+'/account.html?family_setup=1&family_return=1';navigate('https://accounts.newbeansland.org/sign-in?redirect_url='+encodeURIComponent(back));};
}
