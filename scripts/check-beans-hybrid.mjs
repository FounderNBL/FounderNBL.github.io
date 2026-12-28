// Beans visual hybrid ("Figma light") source checks — Desk #120, Dec 10 2026.
// Verifies the must-keeps for the hybrid layer stacked on PR #807:
// the portrait stays the only door, no separate Customize text button,
// header/close/composer/drawer/sheet all present, the five official looks
// unchanged, and the hybrid stylesheet loaded after the experience sheet.
// Figma direction: light #E5E5E5 chat area, black header, dark sidebar,
// gold as an accent only (Send button, "Tools & services" eyebrow).
// Presentation only: no fetch, no Stripe, no remote assets, no crowns.
// Run from the website repo root: node scripts/check-beans-hybrid.mjs
import fs from "node:fs";
import assert from "node:assert/strict";
const read=path=>fs.readFileSync(new URL("../"+path,import.meta.url),"utf8");
const host=read("nbl-world-header.js");
const ui=read("nbl-beans-experience.js");
const hybrid=read("nbl-beans-hybrid.css");
const requireText=(s,needle)=>assert.ok(s.includes(needle),"Missing Beans hybrid contract: "+needle);
const forbidText=(s,needle)=>assert.ok(!s.includes(needle),"Forbidden in Beans hybrid: "+needle);

// Hybrid layer is loaded after the experience layer, by the experience script only.
requireText(ui,"/nbl-beans-hybrid.css?v=20261212-simple-composer");
requireText(ui,'hybridStyle.dataset.nblBeansHybrid="true"');
requireText(ui,"document.head.appendChild(hybridStyle)");
assert.ok(ui.indexOf("/nbl-beans-hybrid.css")>ui.indexOf("/nbl-beans-experience.css"),"Hybrid stylesheet must load after the experience stylesheet");

// Portrait stays the only door: no separate Customize text button.
requireText(ui,"data-nbl-customize-open");
requireText(ui,'open.setAttribute("aria-label","Customize Beans")');
requireText(ui,"avatar.before(open)");
requireText(ui,"open.appendChild(avatar)");
forbidText(ui,'open.textContent="✦ Customize Beans"');
forbidText(ui,"Customize Beans</button>");

// Must-keeps: header, close, composer, drawer, customize sheet.
requireText(ui,'panel.querySelector(".nbl-beans-head")');
requireText(hybrid,".nbl-beans-head");
requireText(hybrid,".nbl-beans-close");
requireText(hybrid,".nbl-beans-composer");
requireText(hybrid,".nbl-beans-send");
requireText(hybrid,".nbl-chat-drawer");
requireText(hybrid,".nbl-beans-customize-sheet");
requireText(hybrid,".nbl-beans-customize-open::after");
requireText(hybrid,".nbl-beans-presence");

// Figma direction: light chat area, dark sidebar, gold accent only.
requireText(hybrid,"#E5E5E5");
requireText(hybrid,".nbl-beans-log");
requireText(hybrid,".nbl-beans-message");
requireText(hybrid,".nbl-beans-presence h2");
requireText(hybrid,"#0b0e14");
requireText(hybrid,".nbl-beans-log{background:transparent}");
requireText(hybrid,"var(--nbl-beans-custom-sidebar,none)");
requireText(hybrid,"var(--nbl-beans-custom-greeting,none)");
requireText(ui,'const preset={look:"standard",color:"#e5e5e5"}');

// Five official looks unchanged.
for(const [key,file] of Object.entries({
 standard:"Beans_Hi_Basic.png",
 crossed:"Beans_Crossarmed.png",
 jersey:"Beans_Hi_Soccer.png",
 cargoWave:"Beans_Hi_Cargo.png",
 cargoPoint:"Beans_Peace_Sign.png"
})){
 requireText(ui,`${key}:Object.freeze({src:"/${file}"`);
 requireText(ui,`data-nbl-look="${key}"`);
 assert.ok(fs.existsSync(new URL("../"+file,import.meta.url)),"Missing official Beans asset: "+file);
}

// Host and experience asset pins move with the compact composer.
requireText(host,'src="/nbl-beans-experience.js?v=20261212-simple-composer"');

// Hybrid is presentation only: black and gold, no crowns, no new endpoints.
forbidText(hybrid,"crown");
forbidText(hybrid,"purple");
forbidText(hybrid,"fetch(");
forbidText(hybrid,"Stripe");
assert.ok(!/url\(/.test(hybrid),"Hybrid CSS must not load remote assets");
console.log("Beans hybrid checks passed (Figma-light layer, portrait door kept, five official looks unchanged).");


// Desk #181: execute the production formatter against a tiny DOM substitute.
// This checks the same function used for both new and restored assistant replies;
// the browser suite separately exercises the real signed-in fixture entry.
class FixtureNode{
 constructor(tag, value=""){this.tag=tag;this.value=value;this.children=[];}
 append(...children){this.children.push(...children);}
 replaceChildren(...children){this.children=children;}
 addEventListener(){}
 set textContent(value){this.value=String(value);this.children=[];}
 get textContent(){return this.value+this.children.map(child=>child.textContent).join("");}
 get innerHTML(){throw Error("Reply renderer must never interpret HTML.");}
 set innerHTML(value){throw Error("Reply renderer must never interpret HTML.");}
}
const documentFixture={createElement:tag=>new FixtureNode(tag),createTextNode:value=>new FixtureNode("#text",String(value))};
const first=host.indexOf("  const appendBeansInline=");
const last=host.indexOf("  const appendBeansServiceActions=",first);
assert.ok(first>=0&&last>first,"Missing real inline renderer for fixture");
const render=new Function("document",host.slice(first,last)+"\nreturn renderBeansContent;")(documentFixture);
const nodes=new FixtureNode("div");
render(nodes,"Hello **Friend**.\n\n- **Buenos días**\n- `**not bold**`\n- **<img src=x onerror=alert(1)>**\nhttps://example.test/beans\n\n**unclosed");
const descend=(node,tag)=>[...(node.tag===tag?[node]:[]),...node.children.flatMap(child=>descend(child,tag))];
assert.deepEqual(descend(nodes,"strong").map(node=>node.textContent),["Friend","Buenos días","<img src=x onerror=alert(1)>"]);
assert.deepEqual(descend(nodes,"code").map(node=>node.textContent),["**not bold**"]);
assert.equal(descend(nodes,"img").length,0);
assert.equal(descend(nodes,"script").length,0);
assert.match(nodes.textContent,/\*\*unclosed$/);
assert.equal(descend(nodes,"a")[0].href,"https://example.test/beans");
assert.equal(descend(nodes,"a")[0].rel,"noopener noreferrer");
assert.match(hybrid,/\.nbl-beans-message-body strong\{\s*display:inline;/);
requireText(hybrid,"max-width:min(88%,72ch)");
requireText(hybrid,"max-width:min(82%,62ch)");
requireText(hybrid,".nbl-beans-message-actions button:focus-visible");
requireText(hybrid,".nbl-beans-message-actions button{min-height:44px}");
requireText(host,'beansExperienceScript.src += "&bag=20261118&mirror=20261228";');
requireText(ui,'/nbl-beans-hybrid.css?v=20261212-simple-composer&mirror=20261228');
requireText(read("index.html"),"/nbl-world-header.js?v=20261224-studio-results&amp;mirror=20261228");
requireText(host,"copyBeansText(content)");
requireText(host,"void speakBeansReply(content)");
requireText(host,"p.textContent=content");
console.log("Beans reply polish: real safe formatter, desktop bounds, keyboard/mobile actions and cache chain verified.");
