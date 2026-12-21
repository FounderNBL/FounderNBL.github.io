import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
// Pulse internal hookup: friendships/messages/profile without owner SQL.
const social = readFileSync("supabase/functions/nbl-social/index.ts", "utf8");
for (const a of ["friend_request","friend_accept","friend_decline","friend_remove","friends_list","social_profile","direct","list_threads","list_messages","send"])
  assert.match(social, new RegExp(`"${a}"`));
assert.match(social, /pulseFriend:"pending"/);
assert.match(social, /pulseFriend:"accepted"/);
assert.match(social, /Only the requester is a member while pending/);
assert.match(social, /metadata->>pulseFriend/);
assert.match(social, /friend_request_daily_limit/);
assert.match(social, /nbl-messenger-push/);
const inbox = readFileSync("pulse/member-inbox.mjs", "utf8");
assert.match(inbox, /25000/);
assert.match(inbox, /message\.length>8000/);
const nova = readFileSync("pulse/nova-pilot.mjs", "utf8");
assert.match(nova, /Go Live/);
assert.match(nova, /Post a Beat/);
console.log("PASS Pulse hookup: friends/messages/profile/polling/Nova guides wired");
assert.match(nova, /\/pulse\/home\/#composeTitle/);
assert.doesNotMatch(nova, /publish\.html/);
assert.match(nova, /do not send your words to an AI/);
assert.doesNotMatch(nova, /fetch\(|XMLHttpRequest|WebSocket/);
