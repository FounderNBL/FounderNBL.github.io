(() => {
"use strict";
const by=id=>document.getElementById(id);
const pages=window.NBLBrotherPages;
if(!Array.isArray(pages)||pages.length!==18){by("book-error").textContent="The coloring book is not available yet.";return;}
const canvas=by("book"),ctx=canvas.getContext("2d"),paint=document.createElement("canvas");
paint.width=canvas.width;paint.height=canvas.height;
const ink=paint.getContext("2d"),saved=new Map(),select=by("page");
const undoStack=[],UNDO_LIMIT=10; // full-page snapshots (918x1188, ~4MB each); capped so undo stays bounded
let index=0,background=null,active=null,last=null,color="#e53935",sequence=0,ready=false,erasing=false,painted=false;
const colors=[["Red","#e53935"],["Orange","#fb8c00"],["Yellow","#fdd835"],["Green","#43a047"],["Blue","#1e88e5"],["Purple","#8e24aa"],["Pink","#ec407a"],["Brown","#795548"],["Black","#202020"],["White","#ffffff"]];
for(const [name,value] of colors){const b=document.createElement("button");b.type="button";b.className="swatch";b.style.backgroundColor=value;b.setAttribute("aria-label",name);b.setAttribute("aria-pressed",String(color===value));b.onclick=()=>{color=value;erasing=false;by("erase").setAttribute("aria-pressed","false");for(const x of by("colors").children)x.setAttribute("aria-pressed",String(x===b));};by("colors").append(b);}
for(let i=0;i<pages.length;i++){const o=document.createElement("option");o.value=String(i);o.textContent=i===0?"Cover":i===16?"Bonus page":i===17?"Your turn":"Story page "+i;select.append(o);}
function render(){if(!background)return;ctx.globalCompositeOperation="source-over";ctx.fillStyle="#fff";ctx.fillRect(0,0,canvas.width,canvas.height);ctx.drawImage(paint,0,0);ctx.globalCompositeOperation="multiply";ctx.drawImage(background,0,0);ctx.globalCompositeOperation="source-over";}
function controls(){by("previous").disabled=!ready||index===0;by("next").disabled=!ready||index===pages.length-1;by("clear").disabled=!ready;by("print").disabled=!ready;by("undo").disabled=!ready||undoStack.length===0;}
async function show(n){if(!Number.isInteger(n)||n<0||n>=pages.length)return; undoStack.length=0; if(ready&&painted)saved.set(index,ink.getImageData(0,0,canvas.width,canvas.height));const id=++sequence;ready=false;active=null;controls();try{const image=new Image();image.src=pages[n];await image.decode();const bitmap=await createImageBitmap(image);if(id!==sequence){bitmap.close();return;}background?.close();background=bitmap;index=n;ink.clearRect(0,0,canvas.width,canvas.height);painted=false;if(saved.has(n))ink.putImageData(saved.get(n),0,0);select.value=String(n);by("page-status").textContent="Page "+(n+1)+" of "+pages.length;ready=true;controls();render();}catch{if(id===sequence)by("book-error").textContent="Could not open this page.";}}
function point(e){const r=canvas.getBoundingClientRect();return [(e.clientX-r.left)*canvas.width/r.width,(e.clientY-r.top)*canvas.height/r.height];}
by("erase").onclick=()=>{erasing=!erasing;by("erase").setAttribute("aria-pressed",String(erasing));};
function stroke(p){ink.globalCompositeOperation=erasing?"destination-out":"source-over";ink.strokeStyle=color;ink.fillStyle=color;ink.lineWidth=Number(by("size").value);ink.lineCap="round";ink.lineJoin="round";ink.beginPath();ink.moveTo(last[0],last[1]);ink.lineTo(p[0],p[1]);ink.stroke();if(last[0]===p[0]&&last[1]===p[1]){ink.beginPath();ink.arc(p[0],p[1],ink.lineWidth/2,0,Math.PI*2);ink.fill();}last=p;render();}
canvas.addEventListener("pointerdown",e=>{if(!ready||active!==null)return;active=e.pointerId;canvas.setPointerCapture(active);undoStack.push(ink.getImageData(0,0,canvas.width,canvas.height));painted=true;if(undoStack.length>UNDO_LIMIT)undoStack.shift();controls();last=point(e);stroke(last);});
canvas.addEventListener("pointermove",e=>{if(ready&&active===e.pointerId)stroke(point(e));});
for(const event of ["pointerup","pointercancel","lostpointercapture"])canvas.addEventListener(event,e=>{if(active===e.pointerId)active=null;});
by("previous").onclick=()=>show(index-1);by("next").onclick=()=>show(index+1);select.onchange=()=>show(Number(select.value));select.disabled=false;
by("clear").onclick=()=>{ink.clearRect(0,0,canvas.width,canvas.height);saved.delete(index);painted=false;undoStack.length=0;controls();render();};by("undo").onclick=()=>{const prev=undoStack.pop();if(!prev)return;ink.putImageData(prev,0,0);if(undoStack.length===0&&!saved.has(index))painted=false;controls();render();};by("print").onclick=()=>window.print();show(0);
})();
