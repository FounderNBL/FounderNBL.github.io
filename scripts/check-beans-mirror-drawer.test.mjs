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

test("Mirror click is busy-guarded before it can overwrite the draft", () => {
  const click = header.split('chatDrawerMirror?.addEventListener("click"')[1].split("chatDrawerGrey")[0];
  assert.match(click, /if\(beansSubmit\.disabled\)\{/);
  assert.match(click, /Beans is still working on the last message\. Try the Mirror again when it finishes\./);
  assert.ok(click.indexOf("beansSubmit.disabled") < click.indexOf("beansInput.value="));
  assert.ok(click.indexOf("beansSubmit.disabled") < click.indexOf("setChatDrawerOpen(false)"));
});

test("Mirror submit invalidates pending history restore and never awaits it", () => {
  const submit = header.split('beansStatus.textContent="Beans is getting ready…"')[1].split("const accountGeneration=")[0];
  const mirrorBranch = submit.split("if(isMirror){")[1].split("}else{")[0];
  assert.match(submit, /const isMirror=text==="Look in the Mirror\. Tell me what's wrong with you\.";/);
  assert.match(mirrorBranch, /invalidateBeansHistoryLoad\(\);/);
  assert.doesNotMatch(mirrorBranch, /loadSignedInBeansHistory|await/);
});

test("Normal submit bounds the history restore and invalidates it on timeout", () => {
  const submit = header.split('beansStatus.textContent="Beans is getting ready…"')[1].split("const accountGeneration=")[0];
  assert.match(submit, /Promise\.race\(\[/);
  assert.match(submit, /window\.setTimeout\(\(\)=>resolve\(true\),4000\)/);
  assert.match(submit, /while\(beansHistoryLoadingFor&&Date\.now\(\)<historyDeadline\)/);
  assert.match(submit, /if\(historyTimedOut\) invalidateBeansHistoryLoad\(\);/);
  assert.doesNotMatch(submit, /^\s*await loadSignedInBeansHistory\(\);$/m);
});

test("Generation change before sending leaves a visible status, not silence", () => {
  assert.match(header, /Your account or conversation changed before sending\. Your message is still here — send again\./);
});

test("Saved-history restore fetch carries an abort signal with a bounded timer", () => {
  const restore = header.split("const loadSignedInBeansHistory=async()=>{")[1].split("const replaceBeansConversation")[0];
  assert.match(restore, /const historyController=new AbortController\(\);/);
  assert.match(restore, /historyAbortTimer=window\.setTimeout\(\(\)=>historyController\.abort\(\),8000\);/);
  assert.match(restore, /signal:historyController\.signal/);
  assert.match(restore, /window\.clearTimeout\(historyAbortTimer\)/);
});
