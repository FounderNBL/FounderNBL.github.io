# Pulse → X (Twitter) connector

**Scope:** authentic X account authorization and **text-only** publishing via the existing `/pulse/publish.html` composer. No X account is auto-connected, and no posts are created without the user's explicit click and browser confirmation.

## Provider configuration: one X developer app, not one key per user

1. Open the official [X Developer Console](https://console.x.com/), create or select a **Web App / confidential client**, and configure its OAuth 2.0 user authentication. Each Pulse member grants their own X account through OAuth; do not ask them for passwords or developer API keys.
2. Register this **exact** callback URL: `https://tvypdakofcrlvnwporhh.supabase.co/functions/v1/nbl-x-connect/callback`.
3. Register the public website `https://newbeansland.org` as the website URL, if X requests it.
4. Configure server-side Supabase Edge Function secrets **by name**, never in GitHub or a browser:
   - `NBL_PULSE_X_CLIENT_ID` — X OAuth 2.0 Client ID
   - `NBL_PULSE_X_CLIENT_SECRET` — corresponding X confidential-client secret
   - `NBL_CONNECT_TOKEN_AES_KEY` — **reuse existing** 32-byte base64 key used by NBL Connect; do not rotate it here or old saved provider grants will become unreadable.
5. Configure OAuth scopes `tweet.read tweet.write users.read offline.access`. New scope grants require the user to re-authorize in X. Never request DMs, follows, account settings or ad permissions.
6. Ensure NBL's X app has appropriate API access/credits. **X charges according to its current pay-per-use pricing.** Do not enable auto-recharge or buy credits without Founder's explicit approval.

## Deployment order

- Apply `server/supabase/migrations/20261130_pulse_x_oauth_provider.sql` to extend the *existing* member-bound encrypted social connections and OAuth states (no duplicate account table).
- Deploy `server/supabase/functions/nbl-x-connect/index.ts` to Supabase with **verify_jwt=false** because Clerk JWTs are validated independently in the function. This is the same auth boundary as existing member-publishing functions, **not an unauthenticated publishing endpoint**.
- Publish the tested website frontend `pulse/publish.html`, `pulse/publish.mjs` and `pulse/index.html` without changing Facebook, Instagram, TikTok, Messenger or Go Live. When missing provider credentials, X remains visibly unconfigured and posting buttons stay disabled.
- Only then connect an actual approved X account and test one intentionally authorized text post with provider credits. X posts are never claimed successful without the real `POST /2/tweets` receipt.

## Security and limitations

- All X secrets, tokens and PKCE verifiers remain on the server. Each record is scoped to an authenticated Clerk subject; OAuth state is random, SHA-256 hashed, expires in ten minutes and is consumed once.
- AES-GCM encrypts X access, refresh and PKCE verifier fields in the **existing** NBL connection tables. OAuth uses PKCE S256; X confidential-client exchanges use HTTP Basic auth. Token changes are owner- and prior-grant-bound.
- X text posting is limited to 280 Unicode code points in this version; X's official weighted counting may reject shorter strings containing certain characters or URLs. It is **not** a media-upload feature. Attempts with a Pulse image or video are rejected rather than silently dropping the media.
- The X create-post action requires an explicit `confirm:"publish"`, uses the actual user's OAuth token, **never retries an uncertain publish**, and only returns published when X supplies a numeric post ID. X credit, rate-limit and token failures are reported without inventing a success.
- Existing posts stay on X after disconnect. Disconnect only deletes this member's stored X grant in Pulse. Revoke app access at X for full provider-side revocation. There is no scheduled posting, cross-post autopublish, paid agent or new provider dependency.

## Verification

Existing `scripts/check-pulse-social-publish.test.mjs` covers X source boundaries along with the Facebook/Instagram/TikTok cases. Run `node --test scripts/check-pulse-social-publish.test.mjs` and `node --check pulse/publish.mjs` as part of Pulse's established PR checks. Treat source checks separately from live X provider evidence and real account authorization.
