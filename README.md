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
