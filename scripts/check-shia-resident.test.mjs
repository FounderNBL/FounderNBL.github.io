import assert from "node:assert/strict";
import { readFileSync } from "node:fs";

// SHIA official artist resident: canonical ShiaNBL, approved-list outbound friends.
const social = readFileSync("supabase/functions/nbl-social/index.ts", "utf8");

assert.match(social, /const SHIA_ID="nbl:shia"/);
assert.match(social, /const SHIA_HANDLE="ShiaNBL"/);
assert.match(social, /SOFT & HOOD/);
assert.match(social, /Drill&NB/);
assert.match(social, /SHIA_AVATAR="data:image\/webp;base64,/);
assert.match(social, /if\(userId===SHIA_ID\)return shiaCard\(\)/);
assert.match(social, /if\(isShiaAlias\(wanted\)\)return SHIA_ID/);
// Inbound requests reach her. Outbound is Founder-operator only, exact
// approved handles only, capped/logged. Shanique is the first approved
// handle (Jamel named her first circle, Dec 21 2026).
assert.match(social, /action==="shia_friend_requests"/);
assert.match(social, /action==="shia_friend_request"/);
assert.match(social, /handle:"Shanique",lane:"engaged_resident"/);
assert.match(social, /approvalRef:"jamel-chat-20261221-1601-shanique"/);
assert.match(social, /action==="shia_friend_approved"/);
assert.match(social, /lane!==approved\.lane\|\|reason!==approved\.reason\|\|approvalRef!==approved\.approvalRef/);
assert.match(social, /dailyCap:5/);
assert.match(social, /shia_candidate_not_approved/);
assert.match(social, /shiaFriendLog/);
assert.match(social, /shiaFriendDoNotRequest/);
assert.match(social, /requesterId===SHIA_ID/);
assert.match(social, /action==="shia_friend_accept"\|\|action==="shia_friend_decline"/);
assert.match(social, /me\.role!=="founder"/);
// Friend rows store Shia under a user_-shaped alias: the table CHECK
// rejects nbl:shia, which silently ate inbound requests before this fix.
assert.match(social, /const SHIA_FRIEND_ID="user_nbl_shia"/);
assert.match(social, /pulseFriend:"pending"/);
assert.match(social, /async function pulseAccept/);
assert.match(social, /metadata->>pulseFriend/);
assert.match(social, /shiaFriend:"pending"/);
assert.match(social, /metadata->>shiaFriend/);
assert.match(social, /async function shiaAccept/);
assert.match(social, /friendResidentId\(pair\.requester_id/);
// DMs only after an accepted friendship.
assert.match(social, /reason:"shia_friend_first"/);
assert.match(social, /pair\?\.status!=="accepted"/);
// Discoverable as a resident, squatters on her handle are not shown.
assert.match(social, /isShiaAlias\(users\[i\]\.handle\)/);
assert.match(social, /officialRole:"artist"/);

assert.match(social, /handleInput\(username\|\|""\)==="shianbl"/);
assert.match(social, /userId:isShia\?SHIA_ID:userId,canonicalUserId:userId/);
assert.match(social, /reason:"shia_approved_list_only"/);
// Public deep link for the SHIA Facebook Page action button.
const socialJs = readFileSync("messenger/social-v1.mjs", "utf8");
assert.match(socialJs, /openLinkedProfile/);
assert.match(socialJs, /Sign in to view @/);
// Founder-only My Pulse control: hidden until the server confirms the
// Founder role; Send uses the exact approved record and re-reads state.
const control = readFileSync("pulse/shia-friend-control.mjs", "utf8");
assert.match(control, /action: "shia_friend_approved"/);
assert.match(control, /action: "shia_friend_request"/);
assert.match(control, /approvalRef: c\.approvalRef/);
assert.match(control, /root\.hidden = false/);
// Exact Jamel-approved welcome DM: acceptance-triggered, once, verbatim.
assert.match(social, /jamel-chat-20261221-1652-shanique-welcome/);
assert.match(social, /Hey Shanique/);
assert.match(social, /my porch is open/);
assert.match(social, /async function maybeSendShiaWelcome/);
assert.match(social, /t\.metadata\?\.shiaFriend!=="accepted"/);
assert.match(social, /shiaWelcome\?\.status==="sent"/);
assert.match(social, /\.is\("metadata->shiaWelcome",null\)/);
assert.match(social, /action==="shia_welcome_send"/);
assert.match(social, /shia_welcome_not_accepted/);
assert.match(social, /welcomeState/);
assert.match(control, /action: "shia_welcome_send"/);
assert.match(control, /approved welcome DM/i);
const myPulse = readFileSync("pulse/my-pulse/index.html", "utf8");
assert.match(myPulse, /id="shiaFriendControl" hidden/);
assert.match(myPulse, /shia-friend-control\.mjs/);
const shiaLink = readFileSync("pulse/@ShiaNBL/index.html", "utf8");
assert.match(shiaLink, /\/pulse\/\?profile=ShiaNBL/);
console.log("PASS Shia resident: canonical ShiaNBL mapping, approved-list outbound, founder-operated");
