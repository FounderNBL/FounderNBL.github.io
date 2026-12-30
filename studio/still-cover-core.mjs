import { layoutBoxes } from "./still-cover-layout.mjs";
// Still · NBL Books. Local-only, shared preview and PDF renderer.
export const COVER_LAYOUTS = Object.freeze(["editorial","cinema","classic"]);
export const COVER_FONTS = Object.freeze({serif:"Georgia, serif",sans:"Arial, sans-serif"});
export const COVER_DPI = 300;
const positive = x=>Number.isFinite(x)&&x>0;
const clamp = (x,min,max)=>Math.min(max,Math.max(min,x));
const hex = (v, fallback)=>/^#[\da-f]{6}$/i.test(v||"")?v:fallback;
export function cropArtwork(width,height,box,positionX=50,positionY=50,zoom=100){
  if(!positive(width)||!positive(height)||!positive(box?.w)||!positive(box?.h))throw Error("Invalid artwork dimensions.");
  const factor=Math.max(box.w/width,box.h/height)*clamp(Number(zoom)||100,100,200)/100;
  const sw=box.w/factor,sh=box.h/factor;
  const sx=(width-sw)*clamp(Number(positionX)||0,0,100)/100;
  const sy=(height-sh)*clamp(Number(positionY)||0,0,100)/100;
  return {sx,sy,sw,sh,ppi:Math.min(sw/box.w,sh/box.h)};
}
export function coverPanels(g){
  const b=g.bleedIn,sp=g.spineIn,w=g.trimWidth??6,h=g.trimHeight??9;
  if(!positive(sp)||!positive(b)||Math.abs(g.widthIn-(2*w+sp+2*b))>0.00002||Math.abs(g.heightIn-(h+2*b))>0.00002)throw Error("Invalid full-wrap geometry.");
  return {back:{x:b,y:b,w,h},spine:{x:b+w,y:b,w:sp,h},front:{x:b+w+sp,y:b,w,h}};
}
function textColor(bg){
  const rgb=bg.match(/[\da-f]{2}/gi).map(x=>parseInt(x,16)/255).map(x=>x<=.04045?x/12.92:((x+.055)/1.055)**2.4);
  return (.2126*rgb[0]+.7152*rgb[1]+.0722*rgb[2])>.179?"#000000":"#ffffff";
}
// Measure every word; split long words by grapheme rather than hide or crop text.
export function wrapCoverText(ctx,text,maxWidth){
  if(!positive(maxWidth))throw Error("Invalid text box.");
  const result=[];
  for(const para of String(text).split(/\n/)){
    let line="";
    for(const word of para.trim().split(/\s+/).filter(Boolean)){
      if(ctx.measureText(word).width>maxWidth){
        if(line){result.push(line);line="";}
        const glyphs=typeof Intl.Segmenter==="function"?Array.from(new Intl.Segmenter(undefined,{granularity:"grapheme"}).segment(word),x=>x.segment):Array.from(word);
        for(const glyph of glyphs){
          if(ctx.measureText(glyph).width>maxWidth)throw Error("A character exceeds the available type area.");
          if(line&&ctx.measureText(line+glyph).width>maxWidth){result.push(line);line="";}
          line+=glyph;
        }
      }else{
        const candidate=line?line+" "+word:word;
        if(line&&ctx.measureText(candidate).width>maxWidth){result.push(line);line=word;}else line=candidate;
      }
    }
    result.push(line);
  }
  return result;
}
// Canvas fonts are measured at normal point sizes (72 units per inch).
// Tiny fractional CSS fonts can round metrics and push glyphs out of safe boxes.
const TYPE_UNITS=72;
export function fitCoverText(ctx,text,box,{family="Georgia, serif",weight="normal",max=0.55,min=0.18,lineHeight=1.23}={}){
  if(!positive(box?.w)||!positive(box?.h))throw Error("Invalid type area.");
  for(let size=max;size>=min-1e-7;size-=0.01){
    ctx.font=weight+" "+(size*TYPE_UNITS)+"px "+family;
    const lines=wrapCoverText(ctx,text,box.w*TYPE_UNITS);
    const metrics=ctx.measureText("Ágj");
    const ascent=positive(metrics.fontBoundingBoxAscent)?metrics.fontBoundingBoxAscent/TYPE_UNITS:size;
    const descent=positive(metrics.fontBoundingBoxDescent)?metrics.fontBoundingBoxDescent/TYPE_UNITS:size*.25;
    const leading=Math.max(size*lineHeight,ascent+descent+size*.08);
    if(lines.length*leading<=box.h+1e-8)return {size,lines,lineHeight:leading,ascent,descent,font:ctx.font};
  }
  throw Error("Text is too long for this layout. Shorten it or choose a different layout.");
}
function drawText(ctx,text,box,opts={},align="left",center=false){
  if(!String(text).trim())return;
  const fit=fitCoverText(ctx,text,box,opts);
  ctx.save();
  try{
    ctx.translate(box.x,box.y);ctx.scale(1/TYPE_UNITS,1/TYPE_UNITS);
    ctx.font=fit.font;ctx.textAlign=align;ctx.textBaseline="alphabetic";
    const start=(center?(box.h-fit.lines.length*fit.lineHeight)/2:0)+fit.ascent;
    for(let i=0;i<fit.lines.length;i++)ctx.fillText(fit.lines[i],align==="center"?box.w*TYPE_UNITS/2:0,(start+i*fit.lineHeight)*TYPE_UNITS);
  }finally{ctx.restore();}
}
function rect(ctx,box,color){ctx.fillStyle=color;ctx.fillRect(box.x,box.y,box.w,box.h);}
export function coverArtworkBox(g,layout){
  const {front:f}=coverPanels(g),b=g.bleedIn;
  if(layout==="cinema")return {x:f.x,y:0,w:f.w+b,h:g.heightIn};
  if(layout==="classic")return {x:f.x+.72,y:f.y+3.05,w:f.w-1.44,h:3.5};
  return {x:f.x+.55,y:f.y+3.1,w:f.w-1.1,h:3.7};
}
export function drawCover(canvas,g,options={},dpi=90,{guides=false}={}){
  const {back,spine,front}=coverPanels(g);
  const ctx=canvas.getContext("2d");
  canvas.width=Math.round(g.widthIn*dpi);canvas.height=Math.round(g.heightIn*dpi);
  // Match physical geometry exactly in both directions, including pixel rounding.
  ctx.setTransform(canvas.width/g.widthIn,0,0,canvas.height/g.heightIn,0,0);
  const freeform=options.layout==="freeform" || front.w!==6 || front.h!==9;
  const layout=COVER_LAYOUTS.includes(options.layout)?options.layout:"editorial";
  const family=COVER_FONTS[options.font]||COVER_FONTS.serif;
  const bg=hex(options.color,"#0d3550"),accent=hex(options.accent,"#d6a14b");
  const fg=textColor(bg);
  rect(ctx,{x:0,y:0,w:g.widthIn,h:g.heightIn},bg);
  rect(ctx,spine,bg);
  let artInfo=null;
  if(freeform){
    const boxes=layoutBoxes({front,back},options.layerBoxes);
    const drawArt=(a,box)=>{
      if(!a)return null;
      const info=cropArtwork(a.naturalWidth||a.width,a.naturalHeight||a.height,box,50,50,100);
      ctx.drawImage(a,info.sx,info.sy,info.sw,info.sh,box.x,box.y,box.w,box.h);
      return info;
    };
    const backInfo=drawArt(options.backArtwork,boxes.backArtwork);
    artInfo=drawArt(options.artwork,boxes.frontArtwork);
    ctx.fillStyle=fg;
    drawText(ctx,options.title||"Your book title",boxes.title,{family,weight:"bold",max:.52,min:.16},"center",true);
    drawText(ctx,options.subtitle||"",boxes.subtitle,{family,max:.24,min:.12},"center",true);
    drawText(ctx,options.author||"Author",boxes.author,{family,weight:"bold",max:.30,min:.12},"center",true);
    drawText(ctx,options.backText||"",boxes.backText,{family,max:.24,min:.12},"left");
    if(guides){ctx.save();ctx.lineWidth=.018;ctx.strokeStyle="#ffffff";ctx.setLineDash([.09,.06]);
      for(const p of [back,front]){ctx.strokeRect(p.x,p.y,p.w,p.h);ctx.strokeStyle="#53e4c8";ctx.strokeRect(p.x+.5,p.y+.5,p.w-1,p.h-1);ctx.strokeStyle="#ffffff";}
      ctx.strokeRect(spine.x,spine.y,spine.w,spine.h);ctx.restore();}
    if(options.selectedLayer&&options.editorPreview&&boxes[options.selectedLayer]){
      const b=boxes[options.selectedLayer];ctx.save();ctx.strokeStyle="#ffd04c";ctx.lineWidth=.035;ctx.strokeRect(b.x,b.y,b.w,b.h);rect(ctx,{x:b.x+b.w-.12,y:b.y+b.h-.12,w:.24,h:.24},"#ffd04c");ctx.restore();}
    return {artInfo,backInfo,spineText:false,dimensions:[g.widthIn,g.heightIn],dpi,boxes};
  }
  if(options.artwork){
    const a=options.artwork,box=coverArtworkBox(g,layout);
    artInfo=cropArtwork(a.naturalWidth||a.width,a.naturalHeight||a.height,box,options.positionX,options.positionY,options.zoom);
    ctx.drawImage(a,artInfo.sx,artInfo.sy,artInfo.sw,artInfo.sh,box.x,box.y,box.w,box.h);
    if(layout==="cinema"){
      // Solid legible panels over art; all text remains in the safe area.
      rect(ctx,{x:front.x,y:0,w:front.w+g.bleedIn,h:front.y+3},bg);
      rect(ctx,{x:front.x,y:front.y+7.45,w:front.w+g.bleedIn,h:g.heightIn-front.y-7.45},bg);
    }
  }
  if(layout==="classic"){
    ctx.strokeStyle=accent;ctx.lineWidth=.035;ctx.strokeRect(front.x+.50,front.y+.50,5,8);
  }else{
    rect(ctx,{x:front.x+.65,y:front.y+.55,w:.9,h:.065},accent);
    rect(ctx,{x:back.x+.65,y:back.y+.65,w:.65,h:.055},accent);
  }
  ctx.fillStyle=fg;
  drawText(ctx,options.title||"Your book title",{x:front.x+.68,y:front.y+.85,w:4.64,h:1.42},{family,weight:"bold",max:.52,min:.21},"center",true);
  drawText(ctx,options.subtitle||"",{x:front.x+.70,y:front.y+2.31,w:4.60,h:.65},{family,max:.24,min:.15},"center",true);
  drawText(ctx,options.author||"Author",{x:front.x+.70,y:front.y+7.58,w:4.60,h:.78},{family,weight:"bold",max:.30,min:.17},"center",true);
  drawText(ctx,options.backText||"",{x:back.x+.70,y:back.y+1.00,w:4.60,h:6.10},{family,max:.24,min:.16},"left");
  // Keep the entire lower-back area free for publisher/barcode placement.
  // No ISBN/barcode claimed; narrow spines intentionally have no lettering.
  const spineText=!!options.spineText&&g.pageCount>=100&&spine.w>=.28;
  if(spineText){
    ctx.save();ctx.translate(spine.x+spine.w/2,spine.y+spine.h/2);ctx.rotate(Math.PI/2);
    drawText(ctx,options.title||"Your book title",{x:-3.55,y:-(spine.w-.12)/2,w:7.1,h:spine.w-.12},{family,weight:"bold",max:.13,min:.075},"center",true);
    ctx.restore();
  }
  if(guides){
    ctx.save();ctx.lineWidth=.018;ctx.strokeStyle="#ffffff";ctx.setLineDash([.09,.06]);
    for(const p of [back,front]){
      ctx.strokeRect(p.x,p.y,p.w,p.h);ctx.strokeStyle="#53e4c8";
      ctx.strokeRect(p.x+.5,p.y+.5,p.w-1,p.h-1);ctx.strokeStyle="#ffffff";
    }
    ctx.strokeRect(spine.x,spine.y,spine.w,spine.h);ctx.restore();
  }
  return {artInfo,spineText,dimensions:[g.widthIn,g.heightIn],dpi};
}
export function renderStillCoverPdf(options,JsPdf,g,makeCanvas=()=>document.createElement("canvas")){
  if(typeof JsPdf!=="function")throw Error("PDF export is not available.");
  if(!String(options.title||"").trim()||!String(options.author||"").trim())throw Error("Add a title and author first.");
  const canvas=makeCanvas();
  try{
    const result=drawCover(canvas,g,{...options,editorPreview:false,selectedLayer:null},COVER_DPI);
    const doc=new JsPdf({unit:"in",format:[g.widthIn,g.heightIn],orientation:"landscape",compress:true});
    doc.setProperties({title:String(options.title)+" cover",author:String(options.author),subject:"NBL Still full-wrap candidate — print validation pending"});
    doc.addImage(canvas.toDataURL("image/jpeg",.97),"JPEG",0,0,g.widthIn,g.heightIn);
    return {blob:doc.output("blob"),pages:1,filename:"nbl-cover-candidate.pdf",printReady:false,luluValidated:false,geometry:g,artPpi:result.artInfo?.ppi??null};
  }finally{canvas.width=1;canvas.height=1;}
}
