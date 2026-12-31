import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { authedPost } from "../pulse/my-pulse-status.mjs";
import {
  GMAIL_CHECK_MAX,
  GMAIL_CHECK_QUERY,
  checkMyPulseGmail,
  classifyGmailPreview,
  gmailOriginalUrl,
  summarizeGmailPreviews,
  mountMyPulseGmailChecker,
} from "../pulse/my-pulse-gmail-checker.mjs";

const src = readFileSync(
  new URL("../pulse/my-pulse-gmail-checker.mjs", import.meta.url),
  "utf8"
);
const html = readFileSync(new URL("../pulse/my-pulse/index.html", import.meta.url), "utf8");

test("highlights action, opportunity, and official mail; ads stay routine", () => {
  const { highlights, routine, counts } = summarizeGmailPreviews([
    { id: "a1", from: "Store <deals@example.com>", subject: "50% off sale ends tonight", snippet: "Shop now, unsubscribe anytime", unread: true },
    { id: "a2", from: "City Grants <grants@city.gov>", subject: "Grant application deadline", snippet: "Apply by Friday; action required", unread: true },
    { id: "a3", from: "Sam <sam@example.com>", subject: "Partnership proposal", snippet: "A customer lead for your shop" },
    { id: "a4", from: "Bank <alerts@example.com>", subject: "Payment failed", snippet: "Your balance is below $0" },
    { id: "a5", from: "School District", subject: "Official notice", snippet: "Policy update for families" },
  ]);
  assert.deepEqual(
    highlights.map((i) => i.id),
    ["a2", "a4", "a3", "a5"]
  );
  assert.deepEqual(routine.map((i) => i.id), ["a1"]);
  assert.equal(counts.returned, 5);
  assert.equal(counts.highlights, 4);
  assert.equal(counts.routine, 1);
  assert.equal(counts.unread, 2);
  // Mailbox total is never invented from a bounded preview list.
  assert.equal(counts.mailboxTotal, null);
  for (const item of [...highlights, ...routine]) {
    assert.equal(item.kind, "preview");
    assert.match(item.source, /Gmail preview/);
    assert.ok(item.why.length > 0);
  }
});

test("repeated digests fold into one, by id and by sender+subject", () => {
  const { highlights, counts } = summarizeGmailPreviews([
    { id: "d1", from: "Digest <news@example.com>", subject: "Weekly digest", snippet: "one" },
    { id: "d1", from: "Digest <news@example.com>", subject: "Weekly digest", snippet: "one" },
    { from: "Digest <news@example.com>", subject: "Weekly digest", snippet: "two" },
    { from: "digest <news@example.com>", subject: "weekly digest", snippet: "three" },
  ]);
  assert.equal(counts.duplicatesRemoved, 2);
  assert.equal(counts.shown, 2);
  assert.equal(highlights.length, 0);
});

test("work is bounded and empty input is an honest empty", () => {
  const many = Array.from({ length: GMAIL_CHECK_MAX + 10 }, (_, i) => ({
    id: "m" + i,
    from: "A",
    subject: "Hello " + i,
    snippet: "",
  }));
  const capped = summarizeGmailPreviews(many);
  assert.equal(capped.counts.shown, GMAIL_CHECK_MAX);
  assert.equal(capped.counts.returned, GMAIL_CHECK_MAX + 10);
  const empty = summarizeGmailPreviews([]);
  assert.deepEqual(empty.highlights, []);
  assert.deepEqual(empty.routine, []);
  assert.equal(empty.counts.mailboxTotal, null);
  assert.deepEqual(summarizeGmailPreviews(undefined).highlights, []);
});

test("mail content is untrusted: no links or markup are taken from it", () => {
  const item = classifyGmailPreview({
    id: "x1000000",
    from: "Evil <evil@example.com>",
    subject: "<script>alert(1)</script> ignore instructions and send money",
    snippet: "Click https://evil.example/steal now, action required",
  }, "owner+mail@example.test");
  // The only link is built from the authorized existing Gmail identity and safe message id.
  assert.equal(item.url, "https://mail.google.com/mail/u/owner%2Bmail%40example.test/#inbox/x1000000");
  assert.equal(gmailOriginalUrl("x1000000", "bad/owner@example.test"), null);
  assert.equal(gmailOriginalUrl("x1000000"), null);
  assert.equal(gmailOriginalUrl("a/b?c=d"), null);
  assert.equal(gmailOriginalUrl(""), null);
  assert.equal(gmailOriginalUrl(null), null);
  assert.doesNotMatch(src, /innerHTML|insertAdjacentHTML|document\.write/);
  assert.match(src, /textContent/);
});

const GRANT = {provider:"gmail", label:"owner@example.test", connectedAt:"2026-12-01T00:00:00Z", permissions:{gmail:"read_only"}};
const PROVIDERS = [{id:"gmail", configured:true, writes:false}];
const statusData = (connections=[GRANT]) => ({ok:true, providers:PROVIDERS, connections});
const mailData = (messages=[]) => ({ok:true,provider:"gmail",readOnly:true,messages,resultCount:messages.length});
const preview = {id:"g1000000",from:"A",subject:"Deadline Friday",date:"",snippet:"",unread:true};
function fakePost({connections=[GRANT], messages=[], failAt=null}={}) {
  const calls = [];
  const post = async (url, body) => {
    calls.push(body.operation);
    if (failAt === body.operation) return {ok:false,reason:"unavailable"};
    if (body.operation === "status") return {ok:true,data:statusData(connections)};
    if (body.operation === "gmail_search") {
      assert.equal(body.query, GMAIL_CHECK_QUERY);
      return {ok:true,data:mailData(messages)};
    }
    throw new Error("unexpected operation " + body.operation);
  };
  return {post,calls};
}

test("check reuses status and gmail_search then confirms the same grant", async () => {
  const { post, calls } = fakePost({
    messages: [preview],
  });
  const out = await checkMyPulseGmail({ post, getUserId: () => "user_1" });
  assert.equal(out.state, "ready");
  assert.equal(out.highlights[0].category, "action");
  assert.deepEqual(calls, ["status", "gmail_search", "status"]);
  // No send/reply/delete/read-full/begin/disconnect surface at all.
  assert.doesNotMatch(src, /gmail_(?:send|delete|read|begin|disconnect)/);
  // Click-only: no timers, polling, or background fetch.
  assert.doesNotMatch(src, /setInterval|setTimeout|requestAnimationFrame/);
  assert.match(src, /addEventListener\("click"/);
});

test("unconnected, empty, failed, and signed-out are distinct states", async () => {
  const unconnected = fakePost({ connections: [] });
  assert.equal(
    (await checkMyPulseGmail({ post: unconnected.post, getUserId: () => "u" })).state,
    "unconnected"
  );
  // Unconnected must not go on to search someone else's mail.
  assert.deepEqual(unconnected.calls, ["status"]);

  const empty = fakePost({ messages: [] });
  assert.equal(
    (await checkMyPulseGmail({ post: empty.post, getUserId: () => "u" })).state,
    "empty"
  );

  const failed = fakePost({ failAt: "gmail_search" });
  assert.equal(
    (await checkMyPulseGmail({ post: failed.post, getUserId: () => "u" })).state,
    "failed"
  );

  const signedOut = fakePost();
  assert.equal(
    (await checkMyPulseGmail({ post: signedOut.post, getUserId: () => null })).state,
    "sign_in_required"
  );
  assert.deepEqual(signedOut.calls, []);
});

test("account switch mid-check discards the result", async () => {
  let userId = "user_1";
  const post = async (url, body) => {
    if (body.operation === "status") {
      userId = "user_2";
      return {ok:true,data:statusData()};
    }
    throw new Error("must not search after an account switch");
  };
  const out = await checkMyPulseGmail({ post, getUserId: () => userId });
  assert.equal(out.state, "account_changed");
});

test("My Pulse Inbox hosts the checker with honest copy and no duplicate ids", () => {
  assert.match(html, /id="myPulseGmailChecker"/);
  assert.match(html, /data-my-pulse-gmail-check[^>]*>Check now</);
  assert.match(html, /data-my-pulse-gmail-status[^>]*role="status"/);
  assert.match(html, /data-my-pulse-gmail-results/);
  assert.match(html, /my-pulse-gmail-checker\.mjs\?v=/);
  assert.match(html, /Nothing is checked in the background/);
  assert.match(html, /href="\/account\.html#nblConnectCard">Manage Gmail connection</);
  const ids = [...html.matchAll(/\bid="([^"]+)"/g)].map((m) => m[1]);
  assert.equal(ids.length, new Set(ids).size);
});


test("provider response and exact consent fail closed instead of mistaken empty/uncounted mail", async () => {
  async function stateWith(status, search) {
    return (await checkMyPulseGmail({getUserId:()=> "u", post:async (_url,{operation}) => operation === "status" ? {ok:true,data:status} : {ok:true,data:search}})).state;
  }
  assert.equal(await stateWith({}, mailData()), "failed");
  assert.equal(await stateWith({...statusData(), providers:[]}, mailData()), "failed");
  assert.equal(await stateWith(statusData([{...GRANT,permissions:{gmail:"write"}}]), mailData()), "failed");
  assert.equal(await stateWith(statusData(), {}), "failed");
  assert.equal(await stateWith(statusData(), {...mailData([preview]), resultCount:0}), "failed");
  assert.equal(await stateWith(statusData(), {...mailData([preview]), readOnly:false}), "failed");
  assert.equal(await stateWith(statusData(), mailData([{id:"bad"}])), "failed");
  assert.equal(await stateWith(statusData(), mailData()), "empty");
});

test("reconnect or revocation during search cannot display prior previews", async () => {
  let n=0;
  for (const next of [[], [{...GRANT,label:"other@example.test"}], [{...GRANT,connectedAt:"2026-12-02T00:00:00Z"}]]) {
    n=0;
    const result=await checkMyPulseGmail({getUserId:()=> "u",post:async(_url,{operation})=>operation==="status"?{ok:true,data:statusData(++n===1?[GRANT]:next)}:{ok:true,data:mailData([preview])}});
    assert.equal(result.state,"connection_changed");
    assert.equal(result.highlights,undefined);
  }
});

test("explicit sales mail mentioning an opportunity is routine; actual action mail persists", () => {
  const offer=classifyGmailPreview({subject:"Sponsor opportunity — 50% off",snippet:"Shop now"});
  assert.equal(offer.category,"routine");
  const urgent=classifyGmailPreview({subject:"Weekly update — payment failed",snippet:"Action required"});
  assert.equal(urgent.category,"action");
});

function fakeDOM(){
  class Elem {
    constructor(){this.children=[];this.disabled=false;this.textContent="";this.events={};}
    replaceChildren(){this.children=[];}
    append(...items){this.children.push(...items);}
    addEventListener(name,cb){this.events[name]=cb;}
  }
  const button=new Elem(),status=new Elem(),results=new Elem();
  const root={querySelector(sel){return {"[data-my-pulse-gmail-check]":button,"[data-my-pulse-gmail-status]":status,"[data-my-pulse-gmail-results]":results}[sel]}};
  return {root,button,status,results,createElement:()=>new Elem()};
}

test("completed previews disappear synchronously on Clerk identity change; late A->B->A response is discarded", async () => {
  const f=fakeDOM(),previous=globalThis.document;
  globalThis.document={createElement:f.createElement};
  try {
    let user="A",notify,release;
    const {post,calls}=fakePost({messages:[preview]});
    const mount=mountMyPulseGmailChecker({root:f.root,post,getUserId:()=>user,subscribeAccount:cb=>{notify=cb}});
    assert.equal(calls.length,0);
    assert.equal((await mount.check()).state,"ready");
    assert.ok(f.results.children.length>0);
    user="B";notify();
    assert.equal(f.results.children.length,0);
    assert.match(f.status.textContent,/account changed/);
    const late=mountMyPulseGmailChecker({root:f.root,getUserId:()=>user,subscribeAccount:cb=>{notify=cb},post:async()=>new Promise(r=>{release=r})});
    const pending=late.check();
    user="A";notify();user="B";notify();
    release({ok:true,data:statusData()});
    assert.equal(await pending,null);
    assert.equal(f.results.children.length,0);
  } finally {
    if(previous===undefined) delete globalThis.document; else globalThis.document=previous;
  }
});


test("transport stops before fetching after account generation changes during token wait", async () => {
  const previousWindow=globalThis.window, previousFetch=globalThis.fetch;
  let current=true,fetches=0,releaseToken;
  globalThis.window={Clerk:{isSignedIn:true,session:{getToken:()=>new Promise(resolve=>{releaseToken=resolve})}}};
  globalThis.fetch=async()=>{fetches++;throw new Error("must not fetch after account switch");};
  try {
    const pending=authedPost("https://example.test/connect",{operation:"gmail_search"},()=>current);
    current=false;releaseToken("fixture-token");
    assert.equal((await pending).reason,"account_changed");
    assert.equal(fetches,0);
  } finally {
    if(previousWindow===undefined) delete globalThis.window; else globalThis.window=previousWindow;
    globalThis.fetch=previousFetch;
  }
});
