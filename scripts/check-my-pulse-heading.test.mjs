import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";

// My Pulse is one page with switchable views: exactly one h1 (the greeting),
// view titles are h2 so screen-reader heading navigation stays truthful.
const html = await readFile(new URL("../pulse/my-pulse/index.html", import.meta.url), "utf8");
assert.equal((html.match(/<h1[\s>]/g) || []).length, 1, "my-pulse must have exactly one h1");
assert.match(html, /<h1 id="greet-title">/, "the one h1 is the greeting");
for (const title of ["Unified inbox", "Create &amp; publish", "Nova 💜", "Profile &amp; connections"]) {
  assert.ok(html.includes(`<h2>${title}</h2>`), `view title is h2: ${title}`);
}
assert.match(html, /\.view-head h1,\.view-head h2\{/, "view-head styling covers h2 titles");
console.log("my-pulse heading: ok");

// Landmarks: My Pulse and Connect each expose one <main> and a skip link to it,
// so keyboard/screen-reader users can bypass the rail/tab bar and top bar.
assert.equal((html.match(/<main[\s>]/g) || []).length, 1, "my-pulse must have exactly one main");
assert.match(html, /<main class="main" id="main" tabindex="-1">/, "my-pulse main landmark");
assert.match(html, /<a class="skip-link" href="#main">Skip to My Pulse<\/a>/, "my-pulse skip link");
const connect = await readFile(new URL("../pulse/connect/index.html", import.meta.url), "utf8");
assert.equal((connect.match(/<h1[\s>]/g) || []).length, 1, "connect must have exactly one h1");
assert.equal((connect.match(/<main[\s>]/g) || []).length, 1, "connect must have exactly one main");
assert.match(connect, /<main class="app" id="socialApp" hidden="" tabindex="-1">/, "connect main landmark keeps socialApp id/hidden");
assert.match(connect, /<a class="skip-link" href="#socialApp">Skip to Pulse Connect<\/a>/, "connect skip link");
for (const page of [html, connect]) {
  assert.match(page, /\.skip-link:focus\{left:0\}/, "skip link becomes visible on focus");
  assert.ok(!page.includes("#0866ff"), "no FB blue token");
}
console.log("pulse landmarks: ok");
for (const page of [html, connect]) {
  assert.match(page, /<meta name="robots" content="noindex">/, "robots noindex meta intact");
  assert.ok(!page.includes('<meta name="robots">'), "no broken robots meta tag");
}
console.log("pulse robots meta: ok");

// Pulse Home: the visible brand is the one h1; one main landmark + skip link,
// same pattern as My Pulse/Connect above.
const home = await readFile(new URL("../pulse/home/index.html", import.meta.url), "utf8");
assert.equal((home.match(/<h1[\s>]/g) || []).length, 1, "pulse home must have exactly one h1");
assert.match(home, /<h1 class="brand-name">pulse<\/h1>/, "pulse home h1 is the visible brand");
assert.equal((home.match(/<main[\s>]/g) || []).length, 1, "pulse home must have exactly one main");
assert.match(home, /<main class="col-center" id="main" tabindex="-1">/, "pulse home main landmark");
assert.match(home, /<a class="skip-link" href="#main">Skip to Pulse Home<\/a>/, "pulse home skip link");
assert.match(home, /\.skip-link:focus\{left:0\}/, "pulse home skip link visible on focus");
assert.match(home, /<meta name="robots" content="noindex">/, "pulse home robots noindex intact");
assert.ok(!home.includes('<meta name="robots">'), "pulse home no broken robots meta");
assert.ok(!home.includes("#0866ff"), "pulse home no FB blue token");
console.log("pulse home heading/landmarks: ok");

// Remaining Pulse pages use the same skip-link + main landmark pattern, so
// keyboard/screen-reader users are not forced through header/nav every visit.
const skipPages = [
  ["../pulse/guide.html", "Skip to Pulse Guide"],
  ["../pulse/publish.html", "Skip to posting"],
  ["../pulse/embed-preview.html", "Skip to post preview"],
  ["../pulse/tiktok-callback.html", "Skip to TikTok sharing"],
  ["../pulse/bring-it-to-life/index.html", "Skip to Bring It To Life"],
  ["../pulse/nova-moment/index.html", "Skip to Nova Moment"],
];
for (const [path, label] of skipPages) {
  const page = await readFile(new URL(path, import.meta.url), "utf8");
  assert.equal((page.match(/<main[\s>]/g) || []).length, 1, `${path} exactly one main`);
  assert.match(page, /<main id="main" tabindex="-1">/, `${path} main landmark`);
  assert.ok(page.includes(`<a class="skip-link" href="#main">${label}</a>`), `${path} skip link`);
  assert.match(page, /\.skip-link:focus\{left:0\}/, `${path} skip link visible on focus`);
  assert.ok(!page.includes("#0866ff"), `${path} no FB blue token`);
}
const publish = await readFile(new URL("../pulse/publish.html", import.meta.url), "utf8");
assert.ok(!/<h3>/.test(publish), "publish network titles do not skip h1 -> h3");
for (const network of ["Facebook", "Instagram", "TikTok", "X (Twitter)"]) {
  assert.ok(publish.includes(`<h2>${network}</h2>`), `publish network title is h2: ${network}`);
}
assert.match(publish, /\.social-network h2\{/, "publish network heading styling covers h2");
console.log("pulse skip links: ok");

// Every Pulse page carries exactly one unique meta description, so a shared
// link or browser tab says what the page is instead of only its bare title.
// Gated pages say so in their description; none claim a live feature.
const describedPages = [
  "../pulse/index.html",
  "../pulse/home/index.html",
  "../pulse/my-pulse/index.html",
  "../pulse/connect/index.html",
  "../pulse/guide.html",
  "../pulse/publish.html",
  "../pulse/embed-preview.html",
  "../pulse/tiktok-callback.html",
  "../pulse/bring-it-to-life/index.html",
  "../pulse/nova-moment/index.html",
  "../pulse/@ShiaNBL/index.html",
];
const descriptions = new Set();
for (const path of describedPages) {
  const page = await readFile(new URL(path, import.meta.url), "utf8");
  const found = [...page.matchAll(/<meta name="description" content="([^"]+)">/g)];
  assert.equal(found.length, 1, `${path} exactly one meta description`);
  const text = found[0][1];
  assert.ok(text.length >= 50 && text.length <= 170, `${path} description 50-170 chars (got ${text.length})`);
  assert.ok(!descriptions.has(text), `${path} description is unique`);
  descriptions.add(text);
}
console.log("pulse meta descriptions: ok");
