import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
const read = path => readFileSync(new URL("../" + path, import.meta.url), "utf8");
const stages = [
  ["home", "--blue:#0866ff", "/messenger/social-v1.mjs?v=20261222-friend-requests-visible", "feedItems"],
  ["connect", "--pulse:#E8480C", "/pulse/connect-bootstrap.mjs?v=20261220-connect-technical", "pulseInboxThreadHost"],
  ["my-pulse", "--pulse:#E8480C", "/pulse/my-pulse-status-adapter.mjs", "checkedAt"]
];
for (const [page, color, entry, target] of stages) {
  const html = read("pulse/" + page + "/index.html");
  assert.ok(html.includes(color), page);
  assert.ok(html.includes('src="' + entry + '"'), page);
  assert.ok(html.includes('id="' + target + '"'), page);
  assert.match(html, /nbl-official-mark\.png/);
  assert.match(html, /id="signIn"/);
  assert.doesNotMatch(html, /visual-shell\.mjs|data:image\/|Maya Chen|Amara Live|data-acct=/);
  const ids = [...html.matchAll(/\sid="([^"]+)"/g)].map(match => match[1]);
  assert.equal(new Set(ids).size, ids.length, page + " duplicate IDs");
}
const router = read("pulse/index.html");
assert.match(router, /location\.replace\("\/pulse\/home\/"\)/);
assert.match(router, /searchParams\.has\("runtime"\)/);
console.log("Three reconnected Pulse stages and runtime escape route passed.");
