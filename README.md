## Current repository operating rules — December 12, 2026

- Follow GitHub access controls, branch protections, required reviews and checks, licensing, and secret-handling rules.
- Follow current authorized project direction and repository instructions. Preserve working features, historical source and unrelated release holds.
- Compare current source, open changes, dependent repositories and deployed revisions before repair or merge. Resolve genuine conflicts without overwriting newer work.
- Complete authorized work where tooling permits; report actual execution evidence and remaining blockers, not promises or repeated approval requests.
- Keep customer interfaces simple and free of unnecessary internal terminology and decorative status symbols. Respect individual presentation preferences.
- Repository flow: the owning repository maintains implementation and tests; deployment hosts serve released revisions; authorized coordination records hold decisions, task ownership, dependencies and receipts, not executable product code. Verify downstream integrations after changes.
- Preserve authentication, account isolation, cost controls and protected content. Signing, spending and separately held releases require their own authorization.

# New Beansland

**Gold · Current Founder direction.** This repository owns the public [New Beansland website](https://newbeansland.org/), the World Cards, and the website entry points for Beans, accounts, and Pulse. [NBL World](https://nblworld.com/) is the independent public discovery and commerce site. Beans owns the canonical AI, Foundation, shared backend, and dedicated Android app. Pulse owns social infrastructure and Pulse Connect. Desk records Founder decisions.

| Area | Location |
| --- | --- |
| Homepage, World Cards and published pages | `index.html` and the existing root HTML routes |
| Account and the Beans web experience | `account.html`, `chat.html`, `member-chat.html`, and their associated modules |
| Social and creator experiences | [pulse/](pulse/), [messenger/](messenger/), [studio/](studio/) |
| Artwork, fonts, media and site resources | [assets/](assets/) and existing public asset URLs |
| Backend integration source and deployment configuration | [server/](server/), [supabase/](supabase/), [config/](config/), `wrangler.jsonc` |
| Operations and recovery | [maintenance/](maintenance/), [docs/](docs/) |
| Verification and CI | [scripts/](scripts/), [tests/](tests/), [.github/workflows/](.github/workflows/) |
| Domain, crawling and public metadata | `CNAME`, `robots.txt`, `sitemap.xml`, `site.webmanifest`, `.well-known/` |

**Purple · Public with context.** The website and the Beans Android app use the same Beans identity. The existing New Beansland account entry point is on `.org`. Legacy website paths such as `/chat.html` and `/member-chat.html` retain their compatibility names. The repository contains website integration source. Provider configuration and protected data are handled by the existing authorized services.

**Red · Protected.** University and game implementation are on hold.

**Gray · Historical.** The [previous README](https://github.com/FounderNBL/FounderNBL.github.io/blob/1d23312270b1fc724420cf908eecb48e83c6d534/README.md) preserves the October routing proposals, legacy names, historical pricing, and previous hosting notes. Current hosting and production behavior must be verified through the deployed site and provider settings.
