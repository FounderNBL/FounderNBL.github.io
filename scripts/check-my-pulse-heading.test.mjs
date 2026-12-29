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
