# Pulse Live external simulcast — HOLD proof & prerequisites

Status: **HELD** (FounderNBL/Pulse#70, open/Backlog). No Facebook, Instagram, or
TikTok LIVE is built, enabled, promoted, or claimed. Existing Facebook /
Instagram / TikTok *posting* integrations are separate, already working, and
must not be reworked or retested for this item. No external broadcast, publish,
spend, provider configuration, or cutover is authorized by this document.

## Hold enforced in current code (verified 2026-12-24, website main)

- `pulse/live.mjs`: Start forces `const destination = "pulse"` and sends
  `facebook_enabled: false, google_enabled: false` on that path.
- `pulse/live.mjs`: destination picker is hidden
  (`show("#pulseLiveDestinationOption", false)` — "Stream Video is the only
  active destination"); Facebook/Google options stay disabled unless server
  capability says ready, and the picker is never shown in this pilot.
- `pulse/index.html` / `pulse/home/index.html`: picker container `hidden`,
  "Pulse only" selected, Facebook/Google options `disabled`. There is **no
  Instagram or TikTok Live destination option at all**.
- Dormant Facebook/Google relay code paths and error strings remain in
  `live.mjs`; they are unreachable from Start while destination is forced.
  A connection/capability badge must never be read as live transmission.
- Synthetic proof: `tests/browser/pulse-live-synthetic.spec.mjs` —
  "Pulse Live starts independently with no Facebook Live control or relay
  request" asserts picker hidden and `facebook_enabled`/`google_enabled`
  false; extended to assert no Instagram/TikTok destination exists.

## Native Pulse Live gate (must pass first, per #70)

External simulcast stays held until Pulse-native Live is demonstrated
end-to-end with recipient-side proof:

- [ ] Host Start → backstage, then distinct Go Live (camera-off/mic-muted
      silent broadcast allowed — website PR #865 merged 2026-12-24;
      Founder hard-refresh retry is the live proof, still pending).
- [ ] Remote viewer (second account/device) sees the live broadcast;
      audio/video state matches host settings.
- [ ] Chosen LiveBeats music plays to viewer and stops cleanly.
- [ ] End Live stops broadcast for host and viewer; no orphan session.
- [ ] Saved replay is retrievable (Watch/download) only if host chose save.
- [ ] Replay can be posted as a normal Pulse Beat draft by host choice;
      no hidden automatic publication.
- [ ] 50 free minutes/month, 25 viewers, per-broadcast cap and cutoff
      enforced server-side (pricing decision on #70, 2026-12-03).

## Per-platform prerequisites (verify at primary source before any build)

Ordinary post credentials are **not** proof of Live rights. Each platform is
evaluated separately, only after the native gate, with real Founder
authorization. Secondary sources conflict (notably Instagram), so nothing
below is claimed as granted to NBL accounts today.

### Facebook
- [ ] Page (not only profile) with Live eligibility and no livestream
      restriction; account/Page age and follower thresholds re-verified.
- [ ] Meta app App Review / Advanced Access for Live Video use; Page
      permissions (e.g. `pages_manage_posts`, `pages_read_engagement`,
      `pages_show_list`; `publish_video` for user timeline) confirmed in
      Meta's current permissions reference — posting approval ≠ Live approval.
- [ ] RTMPS ingest from a single-host fanout; stream key server-side only,
      never in browser code, logs, Desk, or chat.
- [ ] Create/end live-video calls, cleanup on failure, VOD save choice.

### Instagram
- [ ] Confirm at Meta primary docs whether a supported Live create/start
      API is available to this app/account (older docs: `live_media`
      read-only, Live Producer stream-key limited access; newer secondary
      reports claim a Live API — unverified for NBL).
- [ ] Professional account linked to a Facebook Page; Live eligibility
      (public, follower threshold, no restriction) verified on the account.
- [ ] Portrait format/RTMPS ingest, per-broadcast key handling, practice
      mode if offered, comment/moderation limits understood.

### TikTok
- [ ] Content Posting API is video/photo **upload**, not TikTok LIVE
      authorization — do not reuse it as Live proof.
- [ ] Confirm any official LIVE ingest route (e.g. LIVE Studio eligibility:
      age/follower/strike gates, third-party encoder key) on the actual
      account; no documented public LIVE-start API was verified.
- [ ] Stream key handling server-side only; regional/policy limits checked.

## Host + viewer proof checklist (per platform, separately)

Only after native gate + that platform's prerequisites + Founder word:

- [ ] Host explicitly opts in per destination; default remains Pulse only.
- [ ] Independent status shown only after provider confirmation:
      LIVE on Pulse / Facebook / Instagram / TikTok — never inferred.
- [ ] Independent viewer on that platform (not the host screen) sees/hears
      the broadcast; screenshot/timestamp recorded.
- [ ] One destination failing does not kill Pulse Live; status says which.
- [ ] End Live stops every destination; provider confirms ended; replay/VOD
      handling matches host choice on each platform.
- [ ] Retry does not create duplicate broadcasts; cleanup-pending state
      blocks retry until resolved.
- [ ] Cost guard: fanout/relay spend capped and reported before any paid
      relay; no provider plan upgrade without Founder word.
- [ ] Music rights: LiveBeats/replay audio cleared for each external
      platform's rules before simulcast, not assumed from Pulse use.

## Explicitly not done / not authorized

No external live test, no stream keys requested or stored, no App Review
submission, no relay purchase, no UI promotion of external destinations,
no change to working post integrations.
