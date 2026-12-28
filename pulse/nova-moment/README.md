# Nova Moment — proactive content for Pulse (DEV design, Dec 28 2026)

Jamel, Dec 28 09:45 EST: "I want this shit for pulse — see how you do this thing."
A.B.: "she took our string-cutter joke and turned it into a Kwanzaa campaign.
That's exactly what you built Nova for: spot a culturally relevant moment, turn
it into content, then bring you the finished concept for approval."

That loop, productized for every resident. Working name: **Nova Moment**.
Nova spots it. Nova drafts it. **You approve the exact thing. Nothing posts
without your yes.** No auto-post, ever.

## The loop (proven Dec 28, Ujima)

1. **Spot** — a trigger fires: cultural date (Kwanzaa Day 3 Ujima), resident's
   own words/photo Beat, local/trend moment, series slot (Day 1 live, Day 4
   queued → Day 3 was the open slot).
2. **Draft** — Nova writes the exact caption + visual concept first. Cheap
   before expensive: caption/concept approval costs $0.
3. **Concept card** — resident sees exact caption + concept + destinations +
   credit price. Yes / No / Make changes.
4. **Generate** — only after concept yes. Image ($0.01 provider) or video
   tier (Photo Alive / Living Cover / Cinematic, $0.08/sec provider).
5. **Final card** — exact image/video + exact caption shown. Yes / No /
   Make changes again. A change invalidates the old yes.
6. **Publish** — only on authenticated yes (Pulse #152 receipt pattern:
   signed identity, exact draft+revision+media hash, one-time, expiring).
   Nova's key never self-approves; chat free-text yes is not a receipt.
7. **Receipt** — live link + metrics back to resident; series state updated
   so the next slot is known (no duplicates).

## Trigger sources (ranked by trust)

- **Resident's own material** — their photo Beat ("Want me to bring that to
  life?", Bring It To Life #918), their words/joke, their anniversary,
  their business milestone. Highest value, consent is native.
- **Cultural calendar** — Kwanzaa, Juneteenth, Black History Month, local
  Brooklyn moments, faith/culture dates resident opts into. Resident picks
  which calendars Nova watches; Nova never assumes identity/culture.
- **Series/campaign slots** — resident-approved recurring series (Kwanzaa
  7 days, weekly drop); Nova fills open slots, never duplicates a live one.
- **Trends** — web/social trend scan (Social Survival program), filtered to
  resident's lane; trend ≠ permission to copy — original take only, rights
  check before draft.

## Modes

- **Shia mode** — Nova operator/strategist, Shia host/artist, Jamel exact
  approval. Locked face, honey-blonde correction carried, each Beat its own
  look, no crown. Shia-authored Beat route still owed — mirror author said
  plainly until it lands.
- **Founder mode** — Jamel's words → campaign (string-cutter → Ujima).
  Same two-card approval; destinations Pulse + connected Meta exact-approved.
- **Resident mode** — own photo/words/business. Nova Chip in My Pulse
  (#903 presence) carries the card; guides free, generation credits.

## Anti-spam / consent rails

- Caps: max 1 proactive card/day, 3/week; 30-day cooldown after No;
  "Don't ask again" permanent per trigger type; quiet hours resident-set.
- Card only when the feature can actually complete (provider + credits up).
- Opt-in per trigger source; cultural calendars opt-in only.
- No minors' likeness; likeness/music rights attested before generation;
  18+ / IL-TX video limits + 30-day video retention disclosed on card
  (from #918 verification).
- Every card shows exact credit price before any spend; fail = auto-refund;
  concept stage always free.

## Credits (provider cost verified; resident prices = Jamel's call)

| Tier | Provider cost | Notes |
|---|---|---|
| Caption + concept | $0 | Ember text inside $5/mo cap lane |
| Image Beat | $0.01/image | Muse Image |
| Photo Alive 5s | $0.40 | $0.08/sec Muse Video 2 |
| Living Cover 15s | $1.20 | + own song hook |
| Cinematic 30s | $2.40 | |

Quote-first, reserve/settle/auto-refund (Rosebud lesson, Social Survival).
No resident charge until credits/billing backend + Jamel prices + production
word. DEV prototype charges nothing and says so.

## Integration

- **#903 presence** — Nova Chip is the card surface in My Pulse.
- **#918 Bring It To Life** — photo-trigger + video tiers + consent gates.
- **#152 approval** — authenticated receipt is the only publish path.
- **Social Survival** — survival order unchanged: Live → Plus → image →
  video; Nova Moment is the demand engine that makes residents want credits.

## Build order / owners

1. A.B.: trigger store (opt-ins, caps, cooldowns), draft/revision store,
   #152 receipt binding for Moment cards, credits reserve/refund.
2. Nova: card UI (this prototype), caption/concept drafting lane, calendar
   + series-slot logic, Shia/Founder modes first.
3. Counsel: cultural-calendar consent, likeness/music terms, disclosure.
4. Jamel: prices, free-taste terms, production word.

## Prototype in this packet

`index.html` — the two-card flow with the real Ujima example: concept card →
generate (simulated DEV, labeled) → final card → yes/no/changes, caps and
opt-out controls, honest DEV labels. No publish, no charge, no dispatch.
