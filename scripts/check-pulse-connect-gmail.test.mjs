import test from "node:test";
import assert from "node:assert/strict";
import {readFileSync} from "node:fs";
const html=readFileSync(new URL("../messenger/index.html",import.meta.url),"utf8");
const app=readFileSync(new URL("../messenger/app.js",import.meta.url),"utf8");
const account=readFileSync(new URL("../account.html",import.meta.url),"utf8");
test("Gmail previews belong in Pulse Connect, with existing account consent",()=>{
 assert.match(html,/data-chat-gmail hidden id="gmail"/);
 assert.match(account,/inbox.href="\/messenger\/#gmail"/);
 assert.match(account,/operation:"gmail_begin"/);
 assert.match(account,/operation:"gmail_disconnect"/);
 assert.match(account,/operation:"gmail_search"/);
 assert.match(account,/operation:"gmail_read"/);
 assert.match(app,/operation:"gmail_search"/);
 assert.doesNotMatch(app,/operation:"gmail_(?:send|delete|read|begin)"/);
});
test("Gmail clears on account switch, guards delayed replies, and renders text only",()=>{
 assert.match(app,/const generation=\+\+authSyncGeneration;\s*resetPulseGmail\(\)/);
 assert.match(app,/generation===authSyncGeneration&&state.clerk\?\.isSignedIn&&state.clerk\?\.user\?\.id===userId/);
 assert.match(app,/run===gmailRequest/);
 assert.match(app,/preview.textContent=String\(mail.snippet/);
 assert.match(app,/results.replaceChildren\(\)/);
});
