import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// Shia's public Pulse link is what social posts share (Package A UTM link
// lands here), so the stub must carry its own share preview even though it
// redirects into Pulse. Pulse itself is index,follow with a canonical, so
// it belongs in the sitemap robots.txt points crawlers at.
const shia = readFileSync("pulse/@ShiaNBL/index.html", "utf8");
assert.match(shia, /property="og:title" content="SHIA on NBL Pulse \| New Beansland"/);
assert.match(shia, /property="og:url" content="https:\/\/newbeansland\.org\/pulse\/@ShiaNBL\//);
assert.match(shia, /property="og:image" content="https:\/\/newbeansland\.org\/NBL_Pulse_Worldcard\.png"/);
assert.match(shia, /name="twitter:card" content="summary_large_image"/);
assert.match(shia, /rel="canonical" href="https:\/\/newbeansland\.org\/pulse\/\?profile=ShiaNBL"/);
assert.match(shia, /url=\/pulse\/\?profile=ShiaNBL/);

const sitemap = readFileSync("sitemap.xml", "utf8");
assert.match(sitemap, /<loc>https:\/\/newbeansland\.org\/pulse\/<\/loc>/);
const locs = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
assert.equal(new Set(locs).size, locs.length, "sitemap URLs must be unique");
console.log("check-pulse-share-sitemap: ok");
