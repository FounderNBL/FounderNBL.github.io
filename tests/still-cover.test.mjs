import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
import {draftCoverDimensions} from "../nbl-book-print-core.mjs";
import {cropArtwork,coverPanels,coverArtworkBox,wrapCoverText,fitCoverText,drawCover,renderStillCoverPdf,COVER_LAYOUTS} from "../studio/still-cover-core.mjs";
const g=draftCoverDimensions("bw_matte",120);
function mock(){
  const calls=[];
  const ctx={font:"",measureText(s){return {width:[...s].length*(parseFloat(this.font.match(/([0-9.]+)px/)?.[1])||.2)*.5};},setTransform(...a){calls.push(["transform",...a]);},fillRect(){},strokeRect(...a){calls.push(["guide",...a]);},drawImage(...a){calls.push(["art",...a]);},fillText(...a){calls.push(["text",...a]);},save(){},restore(){},translate(){},scale(){},rotate(){},setLineDash(){}};
  const canvas={getContext:()=>ctx,toDataURL:()=>"data:image/jpeg;base64,AA=="};
  return {calls,ctx,canvas};
}
test("exact back/spine/front math accounts for outer bleed and binding allowance",()=>{
  const p=coverPanels(g);
  assert.equal(p.back.x,.125);
  assert.equal(p.spine.x,6.125);
  assert.equal(p.front.x,6.125+g.spineIn);
  assert.ok(Math.abs(p.front.x+6+.125-g.widthIn)<.00002);
  assert.throws(()=>coverPanels({...g,widthIn:12}));
});
test("art crop preserves aspect, position and resolution",()=>{
  const box={w:6,h:9};
  const a=cropArtwork(4000,2000,box,0,50,100),b=cropArtwork(4000,2000,box,100,50,100);
  assert.ok(Math.abs(a.sw/a.sh-6/9)<1e-8);assert.equal(a.sx,0);assert.ok(b.sx>a.sx);
  assert.ok(a.ppi<300);assert.ok(cropArtwork(6000,6000,box,50,50,100).ppi>300);
  assert.ok(cropArtwork(6000,6000,box,50,50,200).ppi<cropArtwork(6000,6000,box,50,50,100).ppi);
});
test("three distinct artwork windows are bounded and cinematic front bleeds",()=>{
  const boxes=COVER_LAYOUTS.map(layout=>coverArtworkBox(g,layout));
  assert.equal(new Set(boxes.map(b=>b.w+":"+b.h)).size,3);
  assert.equal(boxes[1].y,0);
  assert.ok(Math.abs(boxes[1].x+boxes[1].w-g.widthIn)<.00002);
  assert.ok(boxes.every(b=>b.w>0&&b.h>0&&b.x>=0&&b.y>=0));
});
test("long unbroken title is wrapped without losing glyphs",()=>{
  const {ctx}=mock();ctx.font="bold .4px Georgia";
  const title="A".repeat(100);
  assert.equal(wrapCoverText(ctx,title,4.6).join(""),title);
  const fitted=fitCoverText(ctx,title,{w:4.6,h:1.42},{weight:"bold",max:.52,min:.21});
  assert.equal(fitted.lines.join(""),title);
  assert.throws(()=>fitCoverText(ctx,"x".repeat(10000),{w:1,h:.1},{max:.2,min:.15}));
});
test("same renderer supports all layouts, safe guides only when selected, and narrow spine suppression",()=>{
  for(const layout of COVER_LAYOUTS){
    const {canvas,calls}=mock();
    const r=drawCover(canvas,g,{layout,title:"Walk with Me",author:"NBL",subtitle:"A new world",backText:"Original story.",artwork:{width:4000,height:6000},spineText:true},75,{guides:true});
    assert.ok(r.artInfo.ppi>300);assert.equal(r.spineText,true);
    assert.ok(calls.some(x=>x[0]==="guide"));assert.ok(calls.some(x=>x[0]==="art"));
    assert.ok(calls.filter(x=>x[0]==="text").some(x=>x[1]==="Walk with Me"));
  }
  const {canvas,calls}=mock();
  const r=drawCover(canvas,draftCoverDimensions("color_gloss",32),{title:"A short book",spineText:true},75);
  assert.equal(r.spineText,false);assert.ok(!calls.some(x=>x[0]==="guide"));
});
test("PDF exporter uses explicit physical geometry, 300 PPI and no external requests",()=>{
  let constructed, placed, sent;
  class Pdf{
    constructor(o){constructed=o;}
    setProperties(){}
    addImage(...args){placed=args;}
    output(kind){sent=kind;return new Blob(["%PDF"],{type:"application/pdf"});}
  }
  const {canvas,calls}=mock();
  const result=renderStillCoverPdf({title:"My Book",author:"NBL"},Pdf,g,()=>canvas);
  assert.equal(constructed.unit,"in");assert.deepEqual(constructed.format,[g.widthIn,g.heightIn]);assert.equal(placed[4],g.widthIn);assert.equal(placed[5],g.heightIn);
  assert.ok(calls[0][1]>=299.9);assert.equal(sent,"blob");assert.equal(result.luluValidated,false);
  assert.ok(!calls.some(x=>x[0]==="guide"));assert.equal(canvas.width,1);assert.equal(canvas.height,1);
});
test("one editor, free local cover export, quote and reading flow retained",()=>{
  const html=readFileSync(new URL("../book-creator.html",import.meta.url),"utf8");
  const still=readFileSync(new URL("../still.html",import.meta.url),"utf8");
  const ui=readFileSync(new URL("../nbl-book-print-studio.mjs",import.meta.url),"utf8");
  const core=readFileSync(new URL("../studio/still-cover-core.mjs",import.meta.url),"utf8");
  assert.match(still,/href="\/book-creator.html#print-prep"/);
  for(const id of ["print-cover-preview","print-cover-only","print-cover-layout","print-cover-font","print-cover-guides","print-cover-accent","print-subtitle","print-cover-x","print-cover-y","print-cover-zoom","print-final-pages","make-pdf","print-quote-form"])
    assert.match(html,new RegExp('id="'+id+'"'));
  assert.match(ui,/const epoch=\+\+artEpoch/);assert.match(ui,/if\(epoch!==artEpoch\)return/);
  assert.match(ui,/URL\.revokeObjectURL\(url\)/);assert.match(ui,/prepareBookPrintQuoteRequest/);assert.match(ui,/renderStillCoverPdf/);
  assert.doesNotMatch(core,/fetch\(|localStorage|indexedDB|\.upload\(|\.open\(/);
});

import {adjustLayerBox,defaultLayerBoxes,layoutBoxes,layerPanel,hitLayer,templateGeometry} from "../studio/still-cover-layout.mjs";
import {selectPrintPackage,prepareBookPrintQuoteRequest} from "../nbl-book-print-core.mjs";
test("official square template keeps exact print dimensions and narrow spine",()=>{
 const s=selectPrintPackage("square_premium");
 const exact=templateGeometry(s,36,17.391,8.75);
 assert.ok(Math.abs(exact.spineIn-.141)<1e-9);
 assert.deepEqual(coverPanels(exact).front.w,8.5);
 assert.throws(()=>templateGeometry(s,36,12.382,9.25));
 assert.throws(()=>prepareBookPrintQuoteRequest({packageId:s.id,pageCount:36}));
});
test("freeform movement and resize remain inside respective safe panels",()=>{
 const exact=templateGeometry(selectPrintPackage("square_premium"),36,17.391,8.75);
 const panels=coverPanels(exact),boxes=defaultLayerBoxes(panels);
 const b=adjustLayerBox(boxes.title,panels.front,99,99,false);
 assert.ok(b.x+b.w<=panels.front.x+panels.front.w-.5+1e-9);
 assert.ok(b.y+b.h<=panels.front.y+panels.front.h-.5+1e-9);
 const c=adjustLayerBox(boxes.backArtwork,panels.back,99,99,true);
 assert.ok(c.w<=panels.back.w-1&&c.h<=panels.back.h-1);
 assert.equal(layerPanel("backText"),"back");
 const edited=layoutBoxes(panels,{title:b,backArtwork:c});
 assert.deepEqual(edited.title,b);assert.deepEqual(hitLayer(edited,b.x+b.w,b.y+b.h,"title"),{id:"title",resize:true});
});
test("freeform previews separate front/back artwork and exports without editor guides",()=>{
 const exact=templateGeometry(selectPrintPackage("square_premium"),36,17.391,8.75);
 const {canvas,calls}=mock();
 const r=drawCover(canvas,exact,{layout:"freeform",title:"Mommy's Strange Tears",author:"NBL",artwork:{width:4000,height:4000},backArtwork:{width:4000,height:4000},selectedLayer:"title",editorPreview:true},75);
 assert.ok(r.boxes.title);assert.ok(r.artInfo&&r.backInfo);
 assert.equal(calls.filter(x=>x[0]==="art").length,2);
 const other=mock();class Pdf{constructor(o){assert.deepEqual(o.format,[17.391,8.75])}setProperties(){}addImage(){}output(){return new Blob(["%PDF"],{type:"application/pdf"})}}
 const result=renderStillCoverPdf({layout:"freeform",title:"Book",author:"NBL",selectedLayer:"title",editorPreview:true},Pdf,exact,()=>other.canvas);
 assert.equal(result.luluValidated,false);assert.ok(!other.calls.some(x=>x[0]==="guide"));
});
