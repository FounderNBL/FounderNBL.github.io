import { readFileSync } from "node:fs";
import assert from "node:assert";
const html = readFileSync(new URL("../pulse/bring-it-to-life/index.html", import.meta.url), "utf8");
const readme = readFileSync(new URL("../pulse/bring-it-to-life/README.md", import.meta.url), "utf8");
// Nova ask + choices
for (const s of ["Want me to bring that to life?","Bring it to life","Not now","Don't ask again"]) assert(html.includes(s), s);
// tiers + verified provider math
assert(html.includes("muse-video-2.0") && html.includes("muse_video_2"));
assert.equal(10*0.08+10*0.08,1.60); assert.equal(10*0.08,0.80); // Meta input+output vs Runway reference included
for (const s of ["Still","shared NBL Studios","Not Nova-exclusive","Runway route","Meta direct route","Total provider quote","No auto-fallback","reference video","Provider details"]) assert(html.includes(s), s);
assert.equal(5*0.08,0.40); assert.equal(15*0.08,1.20);
for (const s of ["Photo Alive","Living Cover","Cinematic Short"]) assert(html.includes(s), s);
// exact deal + approval spine
for (const s of ["Exact prompt Nova will send","Yes, make it","Make changes","automatic full refund","Nothing posts automatically"]) assert(html.includes(s), s);
// consent gates
for (const s of ["documented consent","No minors and no public figures","mine or licensed","not in Illinois or Texas"]) assert(html.includes(s), s);
assert(html.includes('id="btn-approve" disabled'), "Yes disabled until gates pass");
// DEV honesty: no provider call, no charge, noindex
assert(html.includes("no provider call and no charge happened"));
assert(html.includes('content="noindex,nofollow"'));
assert(!html.includes("api.meta.ai/v1/videos\")") || html.includes("endpoint:"), "endpoint is spec only");
assert(!/fetch\(|XMLHttpRequest/.test(html), "prototype makes no network calls");
// purple, never FB blue
assert(html.includes("#7c3aed") && !html.toLowerCase().includes("#0866ff"));
// README gates + spend
for (const s of ["not ZDR-covered","Illinois","Spent so far: **$0.00**","$5 build"]) assert(readme.includes(s), s);
// exact-deal integrity (Dec 28 hourly audit): photo required, deal change kills old Yes,
// opt-out copy honest about DEV non-persistence, @Audio1 only when audio chosen
for (const s of ["photoName","not chosen yet","Deal changed — your previous Yes no longer counts","not saved yet","promptFor","revokeObjectURL",':focus-visible']) assert(html.includes(s), s);
assert(html.includes("return !!photoName"), "Yes requires a chosen photo");
assert(!html.includes("Don't ask again saved"), "no fake saved claim");
console.log("bring-it-to-life checks PASS");
