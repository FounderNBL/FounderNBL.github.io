import "./check-pulse-directory-friend-state.test.mjs";
import assert from "node:assert/strict";
import test from "node:test";
import { readFileSync } from "node:fs";
import { stripTypeScriptTypes } from "node:module";
import { runInNewContext } from "node:vm";

const ts = readFileSync(new URL("../supabase/functions/nbl-social/index.ts", import.meta.url), "utf8");
const start = ts.indexOf("async function pulseFriendList(");
const end = ts.indexOf("\nasync function member(", start);
assert.ok(start >= 0 && end > start, "Website friendship list handler is required");
const code = stripTypeScriptTypes(ts.slice(start, end));

function exercise({ viewer, pending = [], memberships = [], legacy = [], blocked = [], restricted = [] }) {
  const calls = [];
  const directKey = (a, b) => [a,b].sort().join(":");
  const tables = {
    nbl_social_threads: pending,
    nbl_social_thread_members: memberships,
    nbl_pulse_friend_requests: legacy,
  };
  const db = { from(table) {
    let rows = [...tables[table]];
    let cap = Infinity;
    const value = (row, key) => key.startsWith("metadata->>") ? row.metadata?.[key.slice(11)] : row[key];
    const q = {
      select() { return q; },
      eq(key, expected) { rows = rows.filter(row => value(row,key) === expected); return q; },
      neq(key, expected) { rows = rows.filter(row => value(row,key) != null && value(row,key) !== expected); return q; },
      in(key, values) { rows = rows.filter(row => values.includes(row[key])); return q; },
      like(key, pattern) {
        calls.push([table,key,pattern]);
        let regex = "^";
        for (let i=0;i<pattern.length;i++) {
          const c = pattern[i];
          if (c === "\\") regex += pattern[++i];
          else if (c === "%") regex += ".*";
          else if (c === "_") regex += ".";
          else regex += c;
        }
        const re = new RegExp(regex + "$");
        rows = rows.filter(row => re.test(value(row,key)));
        return q;
      },
      limit(num) { cap=num; return q; },
      then(done, fail) { return Promise.resolve({data:rows.slice(0,cap)}).then(done,fail); },
    };
    return q;
  }};
  const pulseFriendList = runInNewContext(code + "\npulseFriendList", {
    db, directKey, PULSE_FRIENDS:"nbl_pulse_friend_requests", SHIA_ID:"user_shia",
    pulseBlocked:async (_, target) => blocked.includes(target),
    pulseTarget:async (_, target) => { if (restricted.includes(target)) throw Error("restricted"); },
    shiaPair:async()=>null, friendResidentId:v=>v,
    userCard:async id=>({handle:id, verified:false}),
  });
  return { calls, run: async() => JSON.parse(JSON.stringify(await pulseFriendList({ userId:viewer, role:"member" }))) };
}
const row = (id, direct_key, requestedBy, status="pending", thread_type="direct") => ({
  id,direct_key,thread_type,metadata:{pulseFriend:status,requestedBy,directKey:direct_key},
});
test("first-time recipient sees pending requests on either side of the sorted key, with no thread membership", async()=>{
  const f=exercise({viewer:"user_m",pending:[
    row("a","user_a:user_m","user_a"),
    row("z","user_m:user_z","user_z"),
  ]});
  const list=await f.run();
  assert.deepEqual(list.map(v=>[v.handle,v.direction]).sort(),[["user_a","incoming"],["user_z","incoming"]]);
  assert.ok(list.every(v=>!Object.hasOwn(v,"_id")&&!Object.hasOwn(v,"threadId")));
  assert.equal(f.calls.length,2);
  assert.ok(f.calls.every(([,key,pattern])=>key==="direct_key"&&pattern.includes("user\\_m")));
});
test("pending metadata lists no unrelated, group, malformed, blocked, or restricted relationship", async()=>{
  const f=exercise({viewer:"user_m",blocked:["user_b"],restricted:["user_r"],pending:[
    row("unrelated","user_a:user_x","user_a"),
    row("near-match","user_a:userXm","user_a"),
    row("type","user_g:user_m","user_g","pending","group"),
    row("malformed","user_a:user_m:user_x","user_a"),
    row("wrong-requester","user_a:user_m","user_x"),
    row("self","user_a:user_m","user_m"),
    row("no-requester","user_a:user_m",null),
    row("blocked","user_b:user_m","user_b"),
    row("restricted","user_m:user_r","user_r"),
    row("accepted","user_a:user_m","user_a","accepted"),
  ]});
  assert.deepEqual(await f.run(),[]);
});
test("existing membership and migration-table entries do not duplicate incoming", async()=>{
  const f=exercise({viewer:"user_m",pending:[row("same","user_a:user_m","user_a")],
    legacy:[{requester_id:"user_a",recipient_id:"user_m",status:"pending"}],
    memberships:[{thread_id:"same",clerk_user_id:"user_m"},{thread_id:"same",clerk_user_id:"user_a"}]});
  assert.deepEqual((await f.run()).map(v=>[v.handle,v.direction]),[["user_a","incoming"]]);
});
test("Shia recipient discovery has aliased-record fallback",()=>{
  assert.match(ts,/metadata->>shiaFriend/);
  assert.match(ts,/parts\.includes\(SHIA_FRIEND_ID\)/);
  assert.match(ts,/recipientId:residentId/);
});
