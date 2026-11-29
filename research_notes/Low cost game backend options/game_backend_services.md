# Game-specific backend services (accounts, leaderboards, cloud saves) vs rolling your own, for a solo browser-game developer (later Godot / Steam)

Research date: 2026-11-29. All prices USD. "DAU" below means daily players. Where vendors price by MAU, conversions assume DAU/MAU of roughly 20-35% (so ~1,000 DAU = ~3,000-5,000 MAU, ~50,000 DAU = ~150,000-250,000 MAU). That ratio is an assumption, not a sourced figure.

## Nakama (Heroic Labs): self-host cost, Heroic Cloud, leaderboards, tournaments, auth, JS and Godot clients, licence

### Takeaway
Nakama is the strongest fit for the stated needs: Apache-2.0, actively released (v3.42.0 on 2026-11-03), runs on Postgres (or CockroachDB), has cron-scheduled leaderboard resets and tournaments, device/email/Steam/custom auth with account linking, official JS and Godot 4 clients, and relayed multiplayer that could absorb the co-op relay. The catch is cost: Heroic Cloud is quote-based (roughly $280-$400/month per the AWS Marketplace daily rates), and Heroic Labs' own suggested self-host floor is two separate machines (Nakama 1 CPU/3.5 GB plus DB 2 CPU/~8 GB).

### Cited Findings
- Licence Apache-2.0; ~13.8k GitHub stars; "requires CockroachDB or another Postgres wire-compatible server"; can run as small as GCP "g1-small", "n1-standard-1" recommended as production minimum; client SDKs for .NET, Unity, JavaScript, Java, Unreal, Godot, Defold, Swift — [GitHub heroiclabs/nakama](https://github.com/heroiclabs/nakama)
- Latest releases: v3.42.0 (2026-11-03), v3.41.0 (2026-09-18), v3.40.0 (2026-07-13), i.e. roughly every two months — [GitHub releases API](https://api.github.com/repos/heroiclabs/nakama/releases?per_page=3)
- Self-host sizing from Heroic Labs staff (novabyte, 2023-08-03, older source): "the smallest I'd start at" is Nakama server 1 CPU + 3.5 GB RAM and a separate database server 2 CPU + ~8 GB RAM; co-locating both "causes a major performance hit"; any standard VPS works, PaaS hosts like Heroku can be awkward because of port restrictions. The original poster declined "$600/mo" managed hosting and planned a cheap VPS — [Heroic Labs forum, "Low Cost Hosting Options"](https://forum.heroiclabs.com/t/low-cost-hosting-options/4185)
- A user reported a small test server on an AWS t3.micro (2 vCPU, 1 GB), with CockroachDB memory problems in the same thread — [Heroic Labs forum](https://forum.heroiclabs.com/t/minimum-system-requirements-for-cloud-server-and-or-cockroach-memory-leak/6423) (via search snippet)
- Heroic Cloud pricing page: Nakama price not shown publicly (template placeholder; "contact sales"); Nakama CPU from 1 to 64 cores, DB CPU 1 to 16; includes dedicated hardware, managed DB, backups, metrics, load balancing, SSL, logs; "no DAU, MAU, or CCU limits"; a development tier with burstable CPU and micro DB exists but is unpriced. Satori (LiveOps) "starts from $600/month". Support packages: Studio Basic $2,000, Studio Standard $6,000 — [Heroic Cloud pricing](https://heroiclabs.com/pricing/)
- AWS Marketplace listing for Heroic Cloud shows pay-as-you-go Nakama CPU at $13.33/day and a development Nakama CPU at $9.34/day (~$400 and ~$280/month if run continuously; arithmetic by the search summariser, not stated by Heroic) — [AWS Marketplace](https://aws.amazon.com/marketplace/pp/prodview-zfxkalyjehlh2) (via search snippet; not fetched directly)
- Leaderboards: optional reset schedule "defined in CRON format when the leaderboard is created"; records expire at each reset but are not deleted and can be listed by past period; server callbacks fire at expiry; sort ASC/DESC fixed at creation; operators `set`, `best`, `incr`, `decr`; authoritative leaderboards accept scores only from server runtime; creation shown only server-side — [Nakama docs: Leaderboards](https://heroiclabs.com/docs/nakama/concepts/leaderboards/)
- Tournaments: leaderboards with optional cron reset, required duration, optional start/end time, max size (first N joiners), optional join requirement, max attempts per player, and a tournament-end callback for rewards — [Nakama docs: Tournaments](https://heroiclabs.com/docs/nakama/concepts/tournaments/)
- Auth: device ID (docs advise a random UUID, not hardware IDs), email/password, Apple, Game Center, Facebook (incl. Instant), Steam (with friend import), Google, consoles (verified devs only), and custom (validate your own token, e.g. Discord, in a before-hook). One account can hold several device IDs and one ID per social provider; linking an ID owned by another account returns 409 — [Nakama docs: Authentication](https://heroiclabs.com/docs/nakama/concepts/authentication/)
- JS client: package `@heroiclabs/nakama-js` (npm or GitHub Releases), Apache-2.0, ~221 stars, "suits browser and React Native", minimal dependencies, optional protobuf socket adapter `@heroiclabs/nakama-js-protobuf` — [Nakama JS docs](https://heroiclabs.com/docs/nakama/client-libraries/javascript/); [GitHub nakama-js](https://github.com/heroiclabs/nakama-js)
- Godot client: GDScript, "Godot Engine 4.0+" on main branch (`godot-3` branch for Godot 3), Apache-2.0, ~790 stars; the .NET variant needs `GodotHttpAdapter`/`GodotWebSocketAdapter` for HTML5 — [GitHub nakama-godot](https://github.com/heroiclabs/nakama-godot)
- Relayed multiplayer: client-authoritative matches where Nakama forwards messages without inspecting them; one client acts as host; "suit simple 1vs1 or co-op games where cheating is not a major concern"; matches are in-memory and end when the last player leaves; matchmaker can pick the host deterministically — [Nakama docs: Relayed multiplayer](https://heroiclabs.com/docs/nakama/concepts/multiplayer/relayed/)
- Third-party managed Nakama: xCloud lists a plan at $84.99/month (8 vCPU, 24 GB) — [xcloud.host](https://xcloud.host/nakama-hosting/) (via search snippet; vendor marketing)

### Inferences
- Nakama's relayed match model maps closely onto DungeonRaze's host-copy co-op (one client hosts, the server forwards), so consolidating the Cloudflare relay into Nakama is technically plausible, but it would mean replacing a cheap, already-working Worker with an always-on server.
- For a plain dependency-free page, nakama-js would have to be vendored/inlined into the build (no runtime CDN), which is compatible with the project's no-dependency rule only if the bundled file is copied into the source; the docs do not confirm a ready-made UMD/script-tag build.
- Running one small VPS with Nakama and Postgres together is possible for hobby load but goes against Heroic's own advice; it is the cheapest path but the owner then operates backups, upgrades and TLS.
- Weekly, yearly and all-time boards in Nakama = three leaderboards (cron `0 0 * * 1`, `0 0 1 1 *`, none) written by one server RPC on run completion.

### Gaps
- No official public price for Nakama on Heroic Cloud; only the AWS Marketplace daily rates (seen via snippet) and quote-based tiers.
- No sourced current price for a VPS of the recommended size (e.g. Hetzner/DigitalOcean); I did not fetch provider price pages.
- Could not confirm whether nakama-js ships a browser-ready single-file build (UMD/IIFE) usable from a `<script>` tag.
- Nakama Enterprise licence terms were not checked.

## Talo, SilentWolf, LootLocker, PlayFab, Unity Gaming Services, Epic Online Services, AccelByte, Beamable, brainCloud, GameSparks, Colyseus Cloud, Hathora, Firebase: price, Postgres, lock-in, browser JS, Godot 4, 2024-2026 changes

### Takeaway
The cheapest managed options with built-in periodic leaderboards are Talo (free to 10,000 players, $24.99/month to 100,000, MIT and self-hostable, Godot-first, but MySQL + ClickHouse + Redis rather than Postgres) and LootLocker (free under $100k revenue to 10,000 MAU, then a steep $500/month Pro). PlayFab cut its free development tier from 100,000 MAU to 1,000 lifetime accounts in March 2026, Hathora shut down in May 2026, and GameSparks shut down in 2022: the vendor-risk signal in this market is strong. EOS is free but has no confirmed web/browser support. Postgres underneath is only available with Nakama, Supabase (roll-your-own) or Firebase's Cloud SQL option.

### Cited Findings

**Talo**
- Pricing: Indie free, "no time limit or card required", up to 10,000 players; Team $24.99/month or $224.99/year to 100,000; Studio $79.99/month or $719.99/year to 1,000,000; Enterprise quote. Full feature set on all tiers; 5% overage buffer with email warning. Limits are described as "players", not explicitly MAU — [Talo pricing](https://trytalo.com/pricing)
- Features: leaderboards "with scheduled refreshes", custom properties, moderation/hiding entries; auth via Steam, Apple Game Center, Google Play Games, custom/anonymous and built-in login/registration; online/offline save sync; channels for messages to player groups. Fully open source under MIT, Docker images public, self-host any time — [Talo pricing](https://trytalo.com/pricing)
- Refresh intervals allow "daily, weekly, monthly and yearly leaderboards"; Godot plugin 0.21.0 added fetching archived entries from previous periods — [itch.io announcement](https://itch.io/t/4469163/talo-an-open-source-backend-for-managing-players-leaderboards-stats-more); [Godot forum thread](https://forum.godotengine.org/t/talo-godot-4-plugin-for-player-management-auth-leaderboards-stats-more/93997)
- Godot 4 plugin on the Asset Library (version 0.45.0 listing links to docs.trytalo.com) — [Godot Asset Library](https://godotengine.org/asset-library/asset/2936)
- Backend: MIT, ~107 stars, available "via our Godot plugin, Unity package or REST API" (no JS/web SDK listed) — [GitHub TaloDev/backend](https://github.com/TaloDev/backend)
- Self-host stack (Caddy example compose): `mysql:8.4`, `redis:8-alpine`, `clickhouse/clickhouse-server:24.12-alpine`, plus frontend/backend images — [TaloDev/hosting compose](https://raw.githubusercontent.com/TaloDev/hosting/main/examples/caddy/docker-compose.yml)

**SilentWolf**
- Godot-focused: leaderboards (top score per player, "reset leaderboards at set time intervals", metadata), player registration/login with optional email verification, player data storage. Free with a "generous free tier"; paid plans for intensive usage "will eventually arrive". Footer "© 2019-2023", so the page may be stale — [silentwolf.com](https://silentwolf.com/)

**LootLocker**
- Personal: free for organisations under $100,000 combined revenue and funding (self-certified), 10,000 MAU, non-console platforms (Steam, Apple, Google, Epic, Meta, Discord, White Label). Pro: $500/month incl. 10,000 MAU, then $0.015 per extra MAU, adds consoles; 30-day trial (card required). Publisher: custom — [LootLocker pricing](https://lootlocker.com/pricing)
- Leaderboards: cron reset schedules from hourly to yearly, presets `@daily`, `@weekly`, `@monthly`, `@yearly` (weekly = Sunday 00:00 UTC; monthly = 1st 00:00 UTC), plus manual and one-off resets with rewards — [LootLocker blog](https://lootlocker.com/blog/leaderboard-resets-rewards); [docs](https://docs.lootlocker.com/game-systems/leaderboards/how-to/use-scheduled-reset-with-rewards); [changelog](https://lootlocker.com/changelog/manually-resettable-leaderboards)
- Godot SDK: official, pure GDScript, MIT (`lootlocker/godot-sdk`), Asset Library versions 1.0.0-1.3.0 for Godot 4.3; docs say Godot 4.3+ and "only a subset of LootLocker features" is in the SDK — [Godot Asset Library](https://godotengine.org/asset-library/asset/3713); [LootLocker Godot quick start](https://docs.lootlocker.com/the-basics/godot-quick-start)

**PlayFab (Microsoft)**
- Development Mode: "A title in development mode can only have up to 1,000 lifetime player account creations", up to 10 titles. Plans: Pay-as-you-go $0/month + meters; Standard $99/month; Premium $1,999/month. Selected meters: leaderboard reads $0.10/M, writes $0.50/M; statistics reads $0.062/M, writes $0.63/M; profile reads $0.33/M, writes $7.15/M, storage $1.54/GB; CloudScript $0.22/M executions. Multiplayer Server VM prices rise ~6% on 2026-11-01 — [PlayFab pricing](https://developer.microsoft.com/en-us/games/products/playfab/pricing/)
- Change: at GDC on 2026-03-11 Microsoft announced "Foundation Mode" (free, no caps, but only for studios shipping on Xbox and linked to Partner Center); Development Mode fell from 100,000 MAU to 1,000 — [AccelByte blog, 2026-07-02 (competitor source)](https://accelbyte.io/blog/playfab-just-cut-its-free-tier-by-99.-heres-what-that-means-for-your-game). The 2020 pay-as-you-go launch had made the suite free up to 100,000 users in development — [GamesBeat (2020)](https://gamesbeat.com/microsoft-shifts-playfab-game-services-pricing-to-pay-as-you-go/)
- Note: the official page says "lifetime player account creations" while AccelByte says "1,000 MAU"; the official wording is stricter.
- PlayFab has resettable statistics/seasonal leaderboards docs — [MS Learn: resettable statistics](https://learn.microsoft.com/en-ca/gaming/playfab/features/social/tournaments-leaderboards/using-resettable-statistics-and-leaderboards); [MS Learn: seasonal leaderboards](https://learn.microsoft.com/sv-se/gaming/playfab/features/new-leaderboards-statistics/leaderboards/seasonal-leaderboards) (titles from search; reset frequencies not verified in this session)

**Unity Gaming Services (UGS)**
- Pricing: Authentication free; Cloud Save free 5 GiB, 1M writes and 1M reads/month, then $0.50/GiB, $0.025 per 10k writes, $0.009 per 10k reads; Leaderboards "Free for a limited time" (no end date); Relay free for first 50 average monthly CCU then $0.16/CCU + bandwidth $0.09/GiB (US/EU); Lobby 10 GiB/month free; Cloud Code 1M invocations + 20 compute hours free then $1.50/M — [UGS pricing](https://unity.com/products/gaming-services/pricing)
- Usable without Unity: docs say non-Unity developers "can access APIs via web endpoints, or REST APIs"; there is a Leaderboards Player REST API and Admin API; anonymous sign-in is a POST to the player-auth endpoint with a `ProjectId` header — [UGS Leaderboards get started](https://docs.unity.com/en-us/leaderboards/get-started); [UGS client auth](https://docs.unity.com/zh-cn/services-web-apis/client-auth)
- UGS Leaderboards has a resets concept page — [UGS docs: resets](https://docs.unity.com/en-us/leaderboards/concepts/resets) (not fetched)

**Epic Online Services (EOS)**
- Device ID login in the Connect interface creates a persistent pseudo-account so players need no Epic account; game services and PUIDs "do not depend on Epic Account Services"; Device ID not supported on consoles and is lost on mobile uninstall — [EOS: Connect interface](https://onlineservices.epicgames.com/news/accessing-eos-game-services-with-the-connect-interface)
- EOS has native C/C++ SDK plus REST web services gated behind developer org credentials — [apis.io catalogue (aggregator)](https://apis.io/apis/epic-games/epic-online-services/)
- Godot: unofficial EOSG plugin (MIT, Godot 4.2+, EOS SDK 1.17.0, v2.3.0 on Asset Library) supports Windows, Linux, Android, macOS, iOS — no web listed; a product is registered "for free" in the Epic Developer Portal — [GitHub 3ddelano/epic-online-services-godot](https://www.Github.com/3ddelano/epic-online-services-godot); [EOSG docs](https://3ddelano.github.io/epic-online-services-godot)
- Epic published a GameSparks-to-EOS migration guide (2021-09-16) — [EOS: Migrate from GameSparks](https://onlineservices.epicgames.com/en-US/news/migrate)

**AccelByte**
- Public Cloud tier "free forever during development" up to 30 peak CCU (~3,000 MAU at 1% PCCU/MAU), no card; paid by PCCU per day after that — [AccelByte blog, 2026-07-02](https://accelbyte.io/blog/playfab-just-cut-its-free-tier-by-99.-heres-what-that-means-for-your-game)
- AccelByte has published a Godot SDK — [AccelByte blog: AGS SDK for Godot](https://accelbyte.io/blog/accelbyte-gaming-services-sdk-for-godot) (title from search; not fetched)

**Beamable**
- 90-day free trial; Developer $125/month (12.5M API calls, 1,000 MAU); Studio $595 (59.5M, 30,000 MAU); Pro $1,895 (189.5M, 200,000 MAU); Enterprise $3,500+; extra API calls $100 per 10M. SDKs: Unity, Unreal, Web; Godot not mentioned — [Beamable pricing](https://beamable.com/pricing)

**brainCloud**
- Per-app plans: Development free (100 DAU, 1,000 accounts, 1M API calls); Plus $5 (200 DAU); Lite $15 (unlimited DAU, 1M calls); Standard $30 (6M); Business $99 (10M); Business Plus $199 (15M); bulk tiers to $7,705 (1B). Overage from $12 per million calls on lower tiers — [brainCloud pricing](https://getbraincloud.com/pricing)
- A brainCloud Client SDK is listed on the Godot Asset Library — [Godot Asset Library](https://godotengine.org/asset-library/asset/5196)

**GameSparks (cautionary tale)**
- Amazon announced the sunset in 2021; logins and API access ended 2022-09-30; sign-ups were disabled beforehand — [delistedgames.com](https://delistedgames.com/?p=16136); [Tiny Digital Factory on Beamable](https://beamable.com/blog/tiny-digital-factory-turns-to-beamable-for-gamesparks-migration-and-new-titles)
- Killer Queen Black's developer said migrating would be "an almost complete rewrite of the game"; the game ended service 2022-11-30 — [Game Developer](https://gamedeveloper.com/pc/-i-killer-queen-black-i-will-shut-down-in-november-confirms-liquid-bit); [Nintendo Life](https://www.nintendolife.com/news/2022/10/2d-multiplayer-game-killer-queen-black-to-shut-down-next-month)
- A separate "Amazon GameSparks (Preview)" announced March 2022 "is no longer accepting new customers" — [AWS GameSparks getting started](https://aws.amazon.com/gamesparks/getting-started/) (via search snippet)

**Hathora (shut down)**
- Announced 2026-03-04 it would discontinue game hosting after acquisition by Fireworks AI; customers handed to Nitrado's GameFabric; hosting shut down 2026-05-05 per Edgegap; Stormgate lost online modes — [GamesBeat](https://gamesbeat.com/hathora-acquired-will-exit-game-infrastructure-biz-and-hand-over-customers-to-nitrado/); [Edgegap docs](https://docs.edgegap.com/docs/tools-and-integrations/switch-from-hathora); [TechSpot](https://www.techspot.com/news/111969-stormgate-servers-go-dark-following-ai-focused-hosting.html); [Nitrado press release](https://www.gamespress.com/Nitrado-and-Hathora-collaborate-on-customer-transition-to-GameFabric). Stormgate's dev said "end of April" vs Edgegap's May 5 — minor date conflict.

**Colyseus Cloud**
- From $15/month per location, no CCU/DAU/MAU limits, unlimited bandwidth, 32 locations, 99.9% SLA; Cluster (beta) +$100/month; no free tier ("Not at the moment"); framework itself is free/open source and self-hostable; page mentions no database or auth features — [Colyseus Cloud](https://colyseus.io/cloud-managed-hosting/)

**Firebase**
- Spark (free): Auth 50k MAU; Firestore 1 GiB, 20k writes/day, 50k reads/day, 20k deletes/day; Realtime DB 100 simultaneous connections, 1 GB; Cloud Functions not available on Spark. Blaze keeps those quotas then bills; Functions 2M invocations/month free then $0.40/M. "SQL Connect" (Data Connect) uses Cloud SQL for PostgreSQL: 3-month trial, then from ~$9.37/month — [Firebase pricing](https://firebase.google.com/pricing)

**Roll-your-own building blocks**
- Supabase (Postgres): Free $0 (500 MB DB, 50,000 auth MAU, 5 GB egress, shared CPU/500 MB RAM, projects paused after 1 week of inactivity, 2 active projects); Pro from $25/month (8 GB disk, 100,000 MAU then $0.00325/MAU, 250 GB egress, Micro 1 GB compute covered); anonymous sign-ins included — [Supabase pricing](https://supabase.com/pricing)
- Cloudflare D1 (SQLite, same platform as the existing relay Worker): Free 5M rows read/day, 100k rows written/day, 5 GB, queries fail until 00:00 UTC reset when exceeded; Workers Paid includes 25B rows read and 50M rows written/month, then $0.001/M reads and $1.00/M writes, storage $0.75/GB-month — [Cloudflare D1 pricing](https://developers.cloudflare.com/d1/platform/pricing/)

### Inferences
Rough monthly cost by scale (assumptions as stated at top; API-call and write counts are guesses for a game that writes a few rows per run):

| Option | Hobby | ~1,000 DAU | ~50,000 DAU | Postgres? | Browser JS | Godot 4 |
| --- | --- | --- | --- | --- | --- | --- |
| Nakama self-host | one VPS (price not sourced) | 1-2 VPS | 2+ servers, ops burden | Yes | Official nakama-js | Official, 4.0+ |
| Heroic Cloud | ~$280/mo dev rate | ~$400/mo+ | quote | Yes (managed) | same | same |
| Talo cloud | $0 | $0 (<10k players) | $79.99 (Studio) if "players" ~ MAU; ambiguous | No (MySQL+ClickHouse+Redis) | REST only | Official, actively released |
| LootLocker | $0 | $0 (<10k MAU, <$100k revenue) | ~$2,600-$3,350 (Pro $500 + $0.015/MAU over 10k) | No | Not verified | Official, subset of features |
| PlayFab PAYG | $0 until 1,000 lifetime accounts | likely tens of $ (meters) | likely low hundreds | No | Not verified | Not researched |
| brainCloud | $0 (100 DAU) | ~$15-$30 | ~$199+ plus overage | No | Not verified | Asset Library SDK |
| Beamable | trial | $125 | $1,895 | No | Web SDK | None listed |
| UGS (REST) | $0 | ~$0 (within free Cloud Save; leaderboards free "for a limited time") | low, but leaderboard price unknown | No | REST | None official found |
| EOS | $0 | $0 | $0 | No | No web support found | Unofficial EOSG, no web |
| Supabase DIY | $0 (pauses) | $25 | $25+ usage | Yes | Official JS | Community (not researched) |
| Cloudflare D1 DIY | $0 | $0 (100k writes/day) | Workers Paid ($5 base; not sourced here) + small usage | No (SQLite) | fetch() | HTTP |

- Talo is the best "managed but escapable" choice for a Godot future: MIT licence and full self-hosting mean a shutdown is survivable, though its Postgres absence conflicts with the owner's preference.
- LootLocker's free tier is generous but the cliff to $500/month at commercial scale (or at $100k revenue) is the largest of any option.
- PlayFab's 1,000-lifetime-account dev limit makes it effectively pay-as-you-go from launch for a public browser game; meters are cheap but the 2026 cut shows terms can change abruptly.
- EOS is free and pairs naturally with a Steam release (via native SDK), but no evidence was found that it works from a browser page, so it does not fit DungeonRaze today.
- The project's "single hosted HTML page" (content policy blocks other sites) could not reach any of these backends, same as it cannot do co-op; only the GitHub Pages build could.

### Gaps
- Whether LootLocker, PlayFab and brainCloud have maintained browser JavaScript SDKs today (not checked; PlayFab historically had one).
- Exact meaning of Talo's "players" limit (lifetime vs monthly).
- AccelByte paid PCCU rates (pricing page redirected; not retrieved).
- EOS: no fetched official page confirming it is free and listing supported platforms (dev FAQ returned 403; services page needs login). Web/HTML5 support not found.
- UGS leaderboard paid rate and reset options not retrieved; PlayFab statistic reset frequencies not verified.
- PlayFab Godot SDK quality not researched.
- SilentWolf current maintenance status and Godot 4 support not confirmed (site footer dated 2023).
- Cloudflare Workers Paid base price and Hyperdrive (Workers to Postgres) not fetched.

## Which offer weekly, yearly and all-time leaderboards out of the box?

### Takeaway
Nakama (any cron), LootLocker (`@weekly`, `@yearly` presets or cron) and Talo (daily/weekly/monthly/yearly refresh intervals) all support weekly and yearly resets plus non-resetting all-time boards natively, and all keep or expose past periods. SilentWolf resets "at set time intervals" (yearly not confirmed). PlayFab and UGS have reset features whose exact options were not verified here.

### Cited Findings
- Nakama: reset schedule in CRON format, no schedule = never expires; expired records retained and listable by period — [Nakama leaderboards](https://heroiclabs.com/docs/nakama/concepts/leaderboards/)
- LootLocker: cron hourly to yearly, `@weekly` = Sunday 00:00 UTC, `@yearly` preset; manual and one-off resets — [LootLocker blog](https://lootlocker.com/blog/leaderboard-resets-rewards); [Leaderboard scheduling changelog](https://lootlocker.com/changelog/leaderboard-scheduling)
- Talo: "daily, weekly monthly and yearly leaderboards"; archived entries fetchable — [itch.io](https://itch.io/t/4469163/talo-an-open-source-backend-for-managing-players-leaderboards-stats-more)
- SilentWolf: "reset leaderboards at set time intervals" — [silentwolf.com](https://silentwolf.com/)
- PlayFab: resettable statistics and seasonal leaderboards exist — [MS Learn](https://learn.microsoft.com/en-ca/gaming/playfab/features/social/tournaments-leaderboards/using-resettable-statistics-and-leaderboards)

### Inferences
- In every product, "weekly + yearly + all-time" is three boards and three submits (or one server function fanning out); none offers one board viewed three ways.
- LootLocker's `@weekly` resets on Sunday UTC; with Nakama the owner picks the weekday and hour.
- Rolling your own on Postgres needs no reset job at all: store each run with a timestamp and query `WHERE finished_at >= date_trunc('week', now())`, which also keeps history for free.

### Gaps
- UGS reset options (page not fetched); PlayFab exact frequencies; SilentWolf yearly support.

## Do any double as the co-op relay (realtime / matchmaking)?

### Takeaway
Nakama is the only one researched that combines accounts, leaderboards, storage and a relayed realtime match model suited to host-authoritative co-op in a browser (WebSocket client). UGS Relay, EOS P2P, AccelByte lobby/matchmaking and Colyseus offer realtime pieces, but either target engine SDKs, lack browser confirmation, or (Colyseus) lack accounts/leaderboards. Hathora, a realtime host, shut down in 2026.

### Cited Findings
- Nakama relayed matches: server forwards messages, one client hosts, suited to co-op — [Nakama relayed multiplayer](https://heroiclabs.com/docs/nakama/concepts/multiplayer/relayed/)
- Talo channels send text/JSON/live updates to subscribed player groups with shared storage — [Talo pricing](https://trytalo.com/pricing)
- UGS Relay free to 50 average CCU then $0.16/CCU — [UGS pricing](https://unity.com/products/gaming-services/pricing)
- Colyseus Cloud from $15/month per location, no auth/DB features listed — [Colyseus Cloud](https://colyseus.io/cloud-managed-hosting/)
- Hathora hosting closed 2026-05-05 — [Edgegap docs](https://docs.edgegap.com/docs/tools-and-integrations/switch-from-hathora)

### Inferences
- Talo channels might carry co-op messages but they are designed for chat/state broadcast; latency and rate limits for 20-60 Hz game traffic are unknown.
- Keeping the existing Cloudflare Worker relay and adding a separate data store (D1 on the same account, or Supabase/Nakama) avoids putting realtime play behind a vendor that could disappear, as Hathora's customers learned.

### Gaps
- No source checked on whether UGS Relay or EOS P2P can be used from a plain browser page.
- Talo channel throughput limits not found.

## Vendor shutdown risk and mitigation

### Takeaway
The history is poor: GameSparks (2022, a near-rewrite for Killer Queen Black), Amazon GameSparks Preview (closed), Hathora (2026, acquired by an AI company, 90 days' notice) and PlayFab's 99% free-tier cut (2026). Mitigations: prefer open-source self-hostable backends (Nakama Apache-2.0, Talo MIT), keep the game's own canonical copy of run records, and isolate backend calls behind a thin module.

### Cited Findings
- GameSparks ended 2022-09-30 after a 2021 announcement — [delistedgames.com](https://delistedgames.com/?p=16136)
- Killer Queen Black shut down rather than migrate ("an almost complete rewrite") — [Game Developer](https://gamedeveloper.com/pc/-i-killer-queen-black-i-will-shut-down-in-november-confirms-liquid-bit)
- Hathora: 90-day wind-down after Fireworks AI acquisition — [GamesBeat](https://gamesbeat.com/hathora-acquired-will-exit-game-infrastructure-biz-and-hand-over-customers-to-nitrado/)
- PlayFab dev mode 100k MAU to 1,000 (2026-03-11) — [AccelByte blog](https://accelbyte.io/blog/playfab-just-cut-its-free-tier-by-99.-heres-what-that-means-for-your-game); [PlayFab pricing](https://developer.microsoft.com/en-us/games/products/playfab/pricing/)
- Heroic Labs says migrating self-hosted Nakama to Heroic Cloud is possible but the client must switch DNS (remote config or forced update) — [Heroic Labs forum](https://forum.heroiclabs.com/t/low-cost-hosting-options/4185)
- Talo and Nakama are open source (MIT, Apache-2.0) with public Docker images/self-host docs — [Talo pricing](https://trytalo.com/pricing); [GitHub nakama](https://github.com/heroiclabs/nakama)

### Inferences
- A browser game updates on every page load, so pointing it at a new backend is cheap; the hard part of a migration is the accounts and data, which argues for owning the database (Postgres via Nakama/Supabase) or at least a vendor that exports.
- A Steam/Godot port raises the stakes: shipped binaries cannot be force-updated as easily, so put the backend URL behind a domain the owner controls.
- Small, VC-dependent or acquired vendors (Hathora) and big-company side products (GameSparks, PlayFab terms) have both failed; open-source licence is the only mitigation that survives either.

### Gaps
- Data-export capabilities of LootLocker, PlayFab, brainCloud, Beamable not checked.
- Funding/ownership status of Talo (appears to be a small team) and LootLocker not researched.
