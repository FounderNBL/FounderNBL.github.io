'use strict';
(() => {
 const shelf=document.querySelector('#book-shelf'), search=document.querySelector('#book-search'), empty=document.querySelector('#empty-search');
 if(!shelf||!search)return;
 const cards=[...shelf.querySelectorAll('[data-title]')];
 function filter(){const q=search.value.trim().toLowerCase();let count=0;cards.forEach(c=>{c.hidden=!c.dataset.title.toLowerCase().includes(q);if(!c.hidden)count++;});empty.hidden=count>0;}
 search.addEventListener('input',filter);
 const storageKey='nbl-books-saved-cart-v1', offers=new Map();
 let saved=[];
 try{const val=JSON.parse(localStorage.getItem(storageKey)||'[]');if(Array.isArray(val))saved=val.filter(x=>typeof x==='string');}catch{}
 const list=document.querySelector('#cart-list'), status=document.querySelector('#cart-status'), cartEmpty=document.querySelector('#cart-empty'), count=document.querySelector('#cart-count');
 const allowed=['books.newbeansland.org','www.lulu.com','svc.lulu.com'];
 for(const card of cards){for(const link of card.querySelectorAll('.formats .actions a[href]')){
  const url=new URL(link.href);if(url.protocol!=='https:'||!allowed.includes(url.hostname))continue;
  // Do not pretend a browse link for an unverified edition is a checkout.
  if(url.hostname==='books.newbeansland.org'&&url.pathname==='/')continue;
  const key=url.href;offers.set(key,{title:card.dataset.title,label:link.textContent.trim(),href:url.href});
  const add=document.createElement('button');add.type='button';add.className='btn add-cart';add.textContent='Add to cart';add.setAttribute('aria-label','Add '+card.dataset.title+', '+link.textContent.trim()+' to cart');
  add.addEventListener('click',()=>{if(!saved.includes(key))saved.push(key);persist();render();status.textContent='Added '+card.dataset.title+' to cart.';});link.after(add);
 }}
 function persist(){try{localStorage.setItem(storageKey,JSON.stringify(saved));}catch{}}
 function render(){saved=[...new Set(saved)].filter(k=>offers.has(k));list.replaceChildren();for(const key of saved){const offer=offers.get(key),item=document.createElement('li'),title=document.createElement('strong');title.textContent=offer.title+' · '+offer.label;const checkout=document.createElement('a');checkout.href=offer.href;checkout.className='btn primary';checkout.textContent='Checkout';checkout.target='_blank';checkout.rel='noopener noreferrer';const remove=document.createElement('button');remove.type='button';remove.className='btn';remove.textContent='Remove';remove.setAttribute('aria-label','Remove '+offer.title+' from cart');remove.addEventListener('click',()=>{saved=saved.filter(k=>k!==key);persist();render();status.textContent='Removed '+offer.title+'.';});item.append(title,checkout,remove);list.append(item);}count.textContent='('+saved.length+')';cartEmpty.hidden=saved.length>0;}
 render();
})();
