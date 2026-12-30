// Pure shared physical layer layout. All coordinates are inches and stay in the selected panel.
// The editor never claims provider acceptance, charges, or uploads files.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n));
const valid=n=>typeof n==="number"&&Number.isFinite(n);
export const FREEFORM_LAYERS=Object.freeze(["backArtwork","frontArtwork","title","subtitle","author","backText"]);
export function layerPanel(id){return id.startsWith("back")?"back":"front";}
export function safePanel(panel,margin=.5){return {x:panel.x+margin,y:panel.y+margin,w:panel.w-2*margin,h:panel.h-2*margin};}
export function defaultLayerBoxes(panels){
 const p=safePanel(panels.front),b=safePanel(panels.back);
 const box=(p,x,y,w,h)=>({x:p.x+x*p.w,y:p.y+y*p.h,w:w*p.w,h:h*p.h});
 return {frontArtwork:box(p,.02,.28,.96,.54),backArtwork:box(b,.02,.03,.96,.42),
 title:box(p,.03,.02,.94,.18),subtitle:box(p,.08,.20,.84,.09),author:box(p,.06,.84,.88,.13),backText:box(b,.04,.49,.92,.40)};
}
export function clampLayerBox(box,panel){
 if(!box||!["x","y","w","h"].every(k=>valid(box[k])))throw Error("Invalid layer placement.");
 const safe=safePanel(panel);
 const w=clamp(box.w,.5,safe.w),h=clamp(box.h,.35,safe.h);
 return {x:clamp(box.x,safe.x,safe.x+safe.w-w),y:clamp(box.y,safe.y,safe.y+safe.h-h),w,h};
}
export function adjustLayerBox(box,panel,dx,dy,resize=false){
 return clampLayerBox(resize?{...box,w:box.w+dx,h:box.h+dy}:{...box,x:box.x+dx,y:box.y+dy},panel);
}
export function layoutBoxes(panels,custom={}){
 const defaults=defaultLayerBoxes(panels);
 return Object.fromEntries(FREEFORM_LAYERS.map(id=>[id,clampLayerBox(custom[id]||defaults[id],panels[layerPanel(id)])]));
}
export function hitLayer(boxes,x,y,active,handle=.18){
 if(active&&boxes[active]){const b=boxes[active];if(Math.abs(x-b.x-b.w)<=handle&&Math.abs(y-b.y-b.h)<=handle)return {id:active,resize:true};}
 for(const id of [...FREEFORM_LAYERS].reverse()){const b=boxes[id];if(x>=b.x&&x<=b.x+b.w&&y>=b.y&&y<=b.y+b.h)return {id,resize:false};}
 return null;
}
// Width and height must come from the exact print template, not an estimate of a different book.
export function templateGeometry(pack,pageCount,widthIn,heightIn){
 const trimWidth=pack.trimWidth,trimHeight=pack.trimHeight,bleedIn=.125;
 if(!Number.isInteger(pageCount)||pageCount<32||pageCount>800||!valid(widthIn)||!valid(heightIn))throw Error("Enter exact print template dimensions for these pages.");
 const spineIn=widthIn-2*trimWidth-2*bleedIn;
 if(spineIn<=0||spineIn>3||Math.abs(heightIn-(trimHeight+2*bleedIn))>.001)throw Error("Template dimensions do not match the selected paperback trim.");
 return Object.freeze({widthIn,heightIn,trimWidth,trimHeight,spineIn,bleedIn,pageCount,podPackageId:pack.pod_package_id,source:"Print template dimensions entered; file validation pending"});
}
