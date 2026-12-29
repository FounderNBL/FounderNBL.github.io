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
