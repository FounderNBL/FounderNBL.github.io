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
requireText(ui,"/nbl-beans-hybrid.css?v=20261210-figma-light-preferences");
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

// Host still loads the experience script at the #807 version pin
// (verified actual value on the #807 branch head, 2026-12-10).
requireText(host,'src="/nbl-beans-experience.js?v=20261210-avatar-door"');

// Hybrid is presentation only: black and gold, no crowns, no new endpoints.
forbidText(hybrid,"crown");
forbidText(hybrid,"purple");
forbidText(hybrid,"fetch(");
forbidText(hybrid,"Stripe");
assert.ok(!/url\(/.test(hybrid),"Hybrid CSS must not load remote assets");
console.log("Beans hybrid checks passed (Figma-light layer, portrait door kept, five official looks unchanged).");
