# Shia Pulse friend policy

Founder directive, Dec 21, 2026. Supersedes inbound-only.

Shia never sends random friend requests. She may send an outbound Pulse
friend request only when all of these are true:

1. The candidate is on a short list Jamel approved exactly — engaged
   residents, commenters, followers, or artists/creators, each with who,
   why, and the existing connection stated before approval.
2. The exact handle is added to `SHIA_FRIEND_POLICY.approvedHandles` in
   `supabase/functions/nbl-social/index.ts`. First approved handle:
   `shanique` — Jamel named Shanique as Shia's first friend-request circle
   on Dec 21, 2026 (lane `engaged_resident`; her Pulse username `Shanique`
   was uniquely verified in the backend before adding).
3. The Founder-operator action `shia_friend_request` is used with the
   approved lane (`engaged_resident`, `commenter`, `follower`, `artist`),
   the reason, and an approval reference. Shia's own account cannot use
   the ordinary `friend_request` action to initiate.
4. Daily cap: 5 outbound requests per rolling 24 hours.
5. Every request is logged on the direct-thread metadata
   (`shiaFriendApproval`, `shiaFriendLog`).
6. No DM opens until the resident accepts. While pending, only Shia is a
   thread member and the pending thread is hidden from thread lists; the
   resident sees it as an incoming friend request.
7. No chasing: a declined or removed Shia-outbound pair is marked
   `shiaFriendDoNotRequest` and is never re-requested.

Inbound still works the same: residents may request Shia, the Founder
operator reviews the inbound queue (`shia_friend_requests`), and accepts
or declines (`shia_friend_accept` / `shia_friend_decline`). The operator
queue and accept path only act on requests sent to Shia, never on her
outbound requests; residents accept those themselves with `friend_accept`.
