# TikTok connection
Registered Web callback: https://newbeansland.org/pulse/tiktok-callback.html
Webhook: https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-tiktok-connect/webhook
Production credentials: NBL_TIKTOK_CLIENT_KEY and NBL_TIKTOK_CLIENT_SECRET. Keep production disabled until approval using NBL_TIKTOK_PRODUCTION_ENABLED (only true enables).
Sandbox credentials: NBL_TIKTOK_SANDBOX_CLIENT_KEY and NBL_TIKTOK_SANDBOX_CLIENT_SECRET. Clone the production configuration into a Sandbox, register callback, add target TikTok account, enable private Direct Post. Do not replace production keys.
Uses existing NBL_CONNECT_TOKEN_AES_KEY. Grant records are private service-role only. For verified deletion requests, remove member's TikTok grants, states and posting records; revoke the grant first where possible. Webhooks are HMAC-verified; revocation removes matching prior grants. Posting status is owner-checked by polling. No automatic posts, no downloaded third-party videos, no public sandbox posts.
Required scopes: user.info.basic, video.upload, video.publish; video.list optional only if granted. Remove unused products/scopes from review. Share Kit is not used. No music library, collaboration, editing/deletion, messaging, or LIVE permission is claimed.
Run node --test scripts/check-pulse-tiktok.test.mjs; then authenticate a real sandbox target, upload an original video, check status, and disconnect. A real sandbox demo is required before first review.


## Current community access boundary (2026-11-29)
The Founder successfully completed an actual private TikTok Direct Post through the authorized Sandbox app; do not call this a mocked API transfer. The app is nevertheless **unaudited**, not authorized for general public posts. Production rollout is **on hold by Founder instruction**; do not enable `NBL_TIKTOK_PRODUCTION_ENABLED`, modify keys, or claim broad API publishing rights.

TikTok's Sandbox allows at most **10 registered target accounts**, which must be enrolled through TikTok's own developer portal. General NBL members cannot be enrolled through an NBL backend or by a software bypass. TikTok's current unaudited Content Sharing Guidelines also constrain posting accounts and private visibility. Details: https://developers.tiktok.com/docs/en/add-a-sandbox and https://developers.tiktok.com/docs/en/content-sharing-guidelines .

For all other members, the public `/pulse/tiktok-callback.html` now provides **device-native video handoff** (Web Share API, if supported) or TikTok's own website upload destination. The user chooses TikTok in the device chooser, completes the post in TikTok and retains full control of privacy. This requires no TikTok NBL OAuth token, no Supabase media transfer, no NBL credits, no API calls, and no claim of confirmed posting. A device may not list TikTok as a share destination; the official upload website remains the fallback. This is explicitly **not** NBL API direct posting.

Security boundaries: never transfer resident files through NBL or send on the user's behalf in the free handoff; preserve encrypted, member-scoped OAuth grants and saved job isolation for invited testers. No fake success notifications, auto-posting, 3rd-party OAuth bypasses, or mass beta access.
