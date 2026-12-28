# Nova — Bring It To Life (DEV prototype)

Founder build word Dec 28 2026 07:38 EST. **DEV only. Not resident-live.**
No resident charges, no public launch, Nova dispatch unchanged.

## Provider verified primary (Dec 28 2026)

- Meta Model API, model `muse-video-2.0`, `POST https://api.meta.ai/v1/videos`,
  poll `GET /v1/videos/{id}`, download `GET /v1/videos/{id}/content`.
  https://dev.meta.ai/docs/muse-video
- Price https://dev.meta.ai/products/meta-model-api : **$0.08/sec input,
  $0.08/sec output**. Photo Alive 5s = $0.40 provider; Living Cover 15s =
  $1.20; Cinematic 15s = $1.20 (reference images/audio included in output
  charge per Meta docs; input *video* seconds bill extra — our tiers send
  no input video).
- 4–30s clips, 720p only, ratios incl. 1:1 (720×720) and 9:16 (720×1280),
  MP4 H.264 24fps + AAC, sound included. Up to 20 reference images,
  5 reference audios (`@Image1`, `@Audio1`; "Copy the audio from @Audio1
  as is" for exact soundtrack).
- Safety: prompt + reference media + output checked; A-list celebrities /
  national politicians / iconic characters blocked; sexual content with
  minors, sexual/humiliating real-person content, fake endorsements blocked.
  Blocked job ends `failed` / `content_policy_violation`, not retryable.
- Retention: **not ZDR-covered**; job keeps inputs + finished video,
  finished video deleted 30 days after job ends. Disclosure must say this.
- Terms (secondary summaries of Meta legal, Counsel to confirm primary):
  end users 18+, no under-18-targeted products, Muse Video 2 barred in
  Illinois + Texas incl. offering to users there, commercial use intended,
  output owned as between developer and Meta, no standalone resale of API
  access, developer responsible for rights in inputs + AI labeling.
  Counsel must confirm: charging credits inside Pulse (not standalone API
  resale), likeness/music attestation, labeling, tax/refund.

## What is real in this prototype

- Nova Chip prompt card: "Want me to bring that to life?" /
  Bring it to life · Not now (30-day cooldown copy) · Don't ask again.
- Own-photo upload with on-device moving preview (style sample, labeled).
- Three tiers with exact prompt, length, format, verified provider cost.
- Consent gates: own/documented adult consent, no minors/public figures,
  own/licensed song+cover, 18+ and not IL/TX. Yes disabled until all pass.
- Exact deal + Yes/No/Make changes, latest decision wins, honest DEV queue
  state: **no provider call is made from this page**, no charge, private
  My Pulse delivery explained, Beat posting separate exact Yes.

## Gated / not built yet (A.B. backend)

1. Server-side adapter: Foundation/LOCKE → Supabase Edge (api.meta.ai
   egress from Muse VM is 403-blocked; Supabase route is the proven path)
   → `POST /v1/videos` with `safety_identifier` = hashed resident ID.
2. Authenticated approval receipt (#152 pattern): signed, one-time, bound
   to resident + exact prompt/tier/media hash; replay/expired = nothing.
3. Credits reserve/settle/auto-refund ledger, caps, prompt-engine caps
   (1/day, 3/week, 30-day cooldown, permanent opt-out), two-account isolation.
4. R2 owner-scoped upload/delivery, deletion, retention disclosure.
5. One bounded provider proof call (4s = $0.32) under Founder $5 build
   limit, then invoice-vs-math check.

## Spend ledger (Founder $5 build limit, Dec 28)

- Spent so far: **$0.00**. Existing living-cover proof used Nova's Muse
  equipment, no NBL provider charge. Remaining build budget: $5.00.
- Separate from Nova $5/month adult-text cap. No resident charges.

## Jamel production decisions (after A.B. proof)

Credit prices per tier (provider $0.40/$1.20/$1.20 + margin), free taste
or none, caps, retention window, IL/TX + 18+ eligibility wording,
production word.

## #715 Nova part (Dec 28 17:43 ET)

Founder correction: Still is shared NBL Studios visual equipment, not
Nova-exclusive. Nova part done here: Pulse creative workflow now names
Still, one Bring It To Life action, route choice with total provider quote
before exact Yes (Runway reference included vs Meta input-video seconds
extra), provider details on demand, reference-video length in the deal,
no auto-fallback/second charge. Counsel owns Foundation registry/routing +
authenticated Studios host/reservation/settlement (Beans #715); A.B.
independent evidence + Founder final approval before live promotion.
Still DEV, no provider call, no charge. Spent so far: **$0.00**.
