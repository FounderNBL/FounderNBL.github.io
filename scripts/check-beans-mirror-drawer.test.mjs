import assert from "node:assert/strict";
import { test } from "node:test";
import { readFileSync } from "node:fs";

const header = readFileSync(new URL("../nbl-world-header.js", import.meta.url), "utf8");

test("Mirror drawer item sits under New chat and starts hidden", () => {
  const newChat = header.indexOf("data-nbl-drawer-new");
  const mirror = header.indexOf("data-nbl-drawer-mirror");
  const history = header.indexOf("nbl-chat-drawer-history");
  assert.ok(newChat > -1 && mirror > newChat && mirror < history);
  assert.match(header, /data-nbl-drawer-mirror hidden/);
  assert.match(header, /<strong>Look in the Mirror<\/strong>/);
});

test("Mirror reveals only on the exact server founder boolean, fetched on drawer open", () => {
  assert.match(header, /result\?\.meter\?\.founder===true/);
  assert.doesNotMatch(header, /meter\?\.privileged[^)]*drawer-mirror|chatDrawerMirror\.hidden=!.*privileged/);
  assert.match(header, /refreshDrawerMirror\(\)/);
  assert.match(header, /chatDrawerMirror\.hidden=true;\s*\n\s*try\{/);
});

test("Mirror click resets tools and attachments, sets the exact phrase, submits the form", () => {
  const click = header.split('chatDrawerMirror?.addEventListener("click"')[1].split("chatDrawerGrey")[0];
  assert.match(click, /clearBeansTools\(\)/);
  assert.match(click, /beansInput\.value="Look in the Mirror\. Tell me what's wrong with you\."/);
  assert.match(click, /beansForm\.requestSubmit\(\)/);
});
